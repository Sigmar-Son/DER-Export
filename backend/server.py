from fastapi import FastAPI, APIRouter
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List
import uuid
from datetime import datetime

# Import routes
from routes.dice_routes import router as dice_router
from routes.sse_routes import router as sse_router
from routes.session_routes import router as session_router
from routes.logbook_routes import router as logbook_router
from routes.character_routes import router as character_router
from routes.wiki_routes import router as wiki_router
from routes.story_routes import router as story_router

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI(title="Der Eine Ring - Würfeltool API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Define Models for basic status check
class StatusCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class StatusCheckCreate(BaseModel):
    client_name: str

# Add your routes to the router instead of directly to app
@api_router.get("/")
async def root():
    return {"message": "Der Eine Ring Würfeltool API - Bereit zum Würfeln!"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.dict()
    status_obj = StatusCheck(**status_dict)
    _ = await db.status_checks.insert_one(status_obj.dict())
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find().to_list(1000)
    return [StatusCheck(**status_check) for status_check in status_checks]

# Include dice routes
api_router.include_router(dice_router)

# Include SSE routes  
api_router.include_router(sse_router)

# Include session routes
api_router.include_router(session_router)

# Include logbook routes
api_router.include_router(logbook_router)

# Character routes included above

# Include character routes
api_router.include_router(character_router)

# Include wiki routes  
try:
    api_router.include_router(wiki_router)
    print("✅ Wiki routes included successfully")
except Exception as e:
    print(f"❌ Failed to include wiki routes: {e}")

# Include story routes
try:
    api_router.include_router(story_router)
    print("✅ Story routes included successfully")
except Exception as e:
    print(f"❌ Failed to include story routes: {e}")

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def migrate_wiki_images():
    import asyncio
    from routes.wiki_routes import migrate_all_wiki_images
    asyncio.create_task(migrate_all_wiki_images(db))

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()