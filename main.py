from fastapi import FastAPI, HTTPException, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
import yfinance as yf
from pydantic import BaseModel
from typing import Optional, List
from sqlalchemy.orm import Session
import database as db

app = FastAPI(title="Stock Market Simulator API")

# DB 초기화
db.init_db()

# CORS 설정
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Dependency to get DB session
def get_db():
    session = db.SessionLocal()
    try:
        yield session
    finally:
        session.close()

# 확장된 종목 사전
STOCK_LIST = [
    {"name": "삼성전자", "symbol": "005930.KS"},
    {"name": "삼성전자우", "symbol": "005935.KS"},
    {"name": "SK하이닉스", "symbol": "000660.KS"},
    {"name": "LG에너지솔루션", "symbol": "373220.KS"},
    {"name": "삼성바이오로직스", "symbol": "207940.KS"},
    {"name": "현대차", "symbol": "005380.KS"},
    {"name": "기아", "symbol": "000270.KS"},
    {"name": "셀트리온", "symbol": "068270.KS"},
    {"name": "카카오", "symbol": "035720.KS"},
    {"name": "네이버", "symbol": "035420.KS"},
    {"name": "LG화학", "symbol": "051910.KS"},
    {"name": "포스코홀딩스", "symbol": "005490.KS"},
    {"name": "에코프로", "symbol": "086520.KQ"},
    {"name": "에코프로비엠", "symbol": "247540.KQ"},
    {"name": "HLB", "symbol": "028300.KQ"},
    {"name": "알테오젠", "symbol": "191150.KQ"},
    {"name": "애플", "symbol": "AAPL"},
    {"name": "테슬라", "symbol": "TSLA"},
    {"name": "엔비디아", "symbol": "NVDA"},
    {"name": "마이크로소프트", "symbol": "MSFT"},
    {"name": "구글", "symbol": "GOOGL"},
    {"name": "아마존", "symbol": "AMZN"},
    {"name": "메타", "symbol": "META"},
    {"name": "넷플릭스", "symbol": "NFLX"},
    {"name": "비트코인", "symbol": "BTC-USD"},
    {"name": "이더리움", "symbol": "ETH-USD"}
]

def resolve_symbol(query: str) -> str:
    query = query.strip().upper()
    for item in STOCK_LIST:
        if item["name"].upper() == query or item["symbol"].upper() == query:
            return item["symbol"]
    if query.isdigit() and len(query) == 6:
        return f"{query}.KS"
    return query

def fetch_latest_price(symbol: str) -> float:
    try:
        ticker = yf.Ticker(symbol)
        try:
            price = ticker.fast_info['lastPrice']
        except:
            data = ticker.history(period="1d")
            if data.empty: return 0.0
            price = data['Close'].iloc[-1]
        return round(float(price), 2)
    except:
        return 0.0

class StockInfo(BaseModel):
    symbol: str
    price: float
    name: Optional[str] = None
    currency: str

class TradeRequest(BaseModel):
    user_id: int
    symbol: str
    quantity: int
    type: str

@app.get("/stocks/search")
def search_stocks(q: str = Query(...)):
    """검색어와 매칭되는 종목 리스트 반환"""
    query = q.strip().upper()
    results = []
    for item in STOCK_LIST:
        if query in item["name"].upper() or query in item["symbol"].upper():
            results.append(item)
    return results[:10] # 최대 10개 반환

@app.get("/stock/{symbol}", response_model=StockInfo)
def get_stock_price(symbol: str):
    actual_symbol = resolve_symbol(symbol)
    price = fetch_latest_price(actual_symbol)
    
    if price == 0 and ".KS" in actual_symbol:
        actual_symbol = actual_symbol.replace(".KS", ".KQ")
        price = fetch_latest_price(actual_symbol)

    if price == 0:
        raise HTTPException(status_code=404, detail=f"Stock '{symbol}' not found")

    try:
        ticker = yf.Ticker(actual_symbol)
        info = ticker.info
        name = info.get('longName', symbol)
        for item in STOCK_LIST:
            if item["symbol"] == actual_symbol:
                name = item["name"]
                break
        
        return StockInfo(
            symbol=actual_symbol.upper(),
            price=price,
            name=name,
            currency=info.get('currency', 'USD')
        )
    except:
        return StockInfo(symbol=actual_symbol.upper(), price=price, name=symbol, currency="USD")

@app.post("/trade")
def execute_trade(trade: TradeRequest, session: Session = Depends(get_db)):
    user = session.query(db.User).filter(db.User.id == trade.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    current_price = fetch_latest_price(trade.symbol)
    if current_price == 0:
        raise HTTPException(status_code=400, detail="Failed to get current stock price")

    total_cost = current_price * trade.quantity

    if trade.type == "BUY":
        if user.balance < total_cost:
            raise HTTPException(status_code=400, detail="Insufficient balance")
        user.balance -= total_cost
        item = session.query(db.Portfolio).filter(
            db.Portfolio.user_id == trade.user_id, 
            db.Portfolio.symbol == trade.symbol.upper()
        ).first()
        if item:
            new_total_qty = item.quantity + trade.quantity
            item.average_price = ((item.average_price * item.quantity) + total_cost) / new_total_qty
            item.quantity = new_total_qty
        else:
            new_item = db.Portfolio(user_id=trade.user_id, symbol=trade.symbol.upper(), quantity=trade.quantity, average_price=current_price)
            session.add(new_item)
    elif trade.type == "SELL":
        item = session.query(db.Portfolio).filter(db.Portfolio.user_id == trade.user_id, db.Portfolio.symbol == trade.symbol.upper()).first()
        if not item or item.quantity < trade.quantity:
            raise HTTPException(status_code=400, detail="Not enough shares to sell")
        user.balance += total_cost
        item.quantity -= trade.quantity
        if item.quantity == 0:
            session.delete(item)

    transaction = db.Transaction(user_id=trade.user_id, symbol=trade.symbol.upper(), type=trade.type, quantity=trade.quantity, price=current_price)
    session.add(transaction)
    session.commit()
    return {"message": f"Successfully {trade.type}ed {trade.quantity} shares", "new_balance": user.balance}

@app.get("/stock/{symbol}/history")
def get_stock_history(symbol: str, period: str = "1mo"):
    actual_symbol = resolve_symbol(symbol)
    try:
        ticker = yf.Ticker(actual_symbol)
        data = ticker.history(period=period)
        if data.empty and ".KS" in actual_symbol:
            actual_symbol = actual_symbol.replace(".KS", ".KQ")
            ticker = yf.Ticker(actual_symbol)
            data = ticker.history(period=period)

        history = []
        for date, row in data.iterrows():
            history.append({"date": date.strftime("%Y-%m-%d"), "price": round(row['Close'], 2)})
        return history
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/user/{user_id}")
def get_user_info(user_id: int, session: Session = Depends(get_db)):
    user = session.query(db.User).filter(db.User.id == user_id).first()
    if not user:
        return {"id": user_id, "needs_setup": True}
    portfolio = session.query(db.Portfolio).filter(db.Portfolio.user_id == user_id).all()
    portfolio_list = [{"id": p.id, "symbol": p.symbol, "quantity": p.quantity, "average_price": p.average_price} for p in portfolio]
    return {"id": user.id, "username": user.username, "balance": user.balance, "character_type": user.character_type, "portfolio": portfolio_list, "needs_setup": False}

@app.post("/setup/{user_id}")
def setup_user(user_id: int, request: dict, session: Session = Depends(get_db)):
    char_type = request.get("character_type", "STUDENT")
    CHARACTERS = {
        "STUDENT": 5000000.0,
        "SALARYMAN": 20000000.0,
        "PRO": 100000000.0,
        "GAMBLER": 1000000.0
    }
    balance = CHARACTERS.get(char_type.upper(), 5000000.0)
    
    user = session.query(db.User).filter(db.User.id == user_id).first()
    if not user:
        user = db.User(id=user_id, username=f"User_{user_id}", balance=balance, character_type=char_type.upper())
        session.add(user)
    else:
        user.balance = balance
        user.character_type = char_type.upper()
        session.query(db.Portfolio).filter(db.Portfolio.user_id == user_id).delete()
        session.query(db.Transaction).filter(db.Transaction.user_id == user_id).delete()
    session.commit()
    return {"message": "Setup complete"}

@app.get("/stocks/prices")
def get_multiple_prices(symbols: str):
    symbol_list = symbols.split(",")
    prices = {}
    for sym in symbol_list:
        prices[sym] = fetch_latest_price(sym)
    return prices
