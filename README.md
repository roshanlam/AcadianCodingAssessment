# MAG7 Interactive Return Viewer

A full-stack web application for visualizing daily returns of the MAG7 stocks (Microsoft, Apple, Google, Amazon, NVIDIA, Meta, and Tesla) using real-time data from Yahoo Finance.

## Setup Instructions

### Prerequisites
- Python 3.8+
- Node.js 18+
- npm or yarn

### Backend Setup
1. Navigate to the backend directory: `cd backend`
2. Create a virtual environment: `python3 -m venv venv`
3. Activate the virtual environment:
   - On macOS/Linux: `source venv/bin/activate`
   - On Windows: `venv\Scripts\activate`
4. Install dependencies: `pip install -r app/requirements.txt`

### Frontend Setup
1. Navigate to the frontend directory: `cd frontend`
2. Install dependencies: `npm install`

## How to Run Frontend + Backend

### Start Backend
1. Ensure you're in the backend directory with your virtual environment activated
2. Run the server: `uvicorn app.main:app --reload`
3. Backend will be available at `http://localhost:8000`

### Start Frontend
1. In a new terminal, navigate to the frontend directory
2. Start the development server: `npm run dev`
3. Frontend will be available at `http://localhost:5173`
4. The app will automatically connect to the backend

## Assumptions Made
- **Ports**: Ports 8000 (backend) and 5173 (frontend) are available
- **Date Range**: Users will select reasonable date ranges (not too far in the past)
  - **Reasonable**: Last 30 days, last 3 months, last year, YTD
  - **Unreasonable**: 10+ years ago, dates before 2000, extremely long ranges
  - **Why**: Yahoo Finance's unofficial API (yfinance) has reliability issues with very old data and can hit rate limits with excessive requests
- **Market Hours**: Data is fetched for trading days only
- **Rate Limits**: Yahoo Finance API rate limits are respected and only reasonable requests near the limits are to be used.