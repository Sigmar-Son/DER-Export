#!/usr/bin/env python3
import asyncio
import os
from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime
import uuid
from pathlib import Path

async def import_rules():
    # MongoDB connection
    MONGO_URL = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
    client = AsyncIOMotorClient(MONGO_URL)
    db = client.fellowship_dice
    
    # Wiki directory
    wiki_dir = Path("/app/backend/uploads/wiki")
    
    rules = [
        {"title": "Reisen - Seite 1", "file": "reisen-seite-1.png"},
        {"title": "Reisen - Seite 2", "file": "reisen-seite-2.png"},
        {"title": "Reisen - Seite 3", "file": "reisen-seite-3.png"},
        {"title": "Reisen - Seite 4", "file": "reisen-seite-4.png"},
        {"title": "Reisen - Seite 5", "file": "reisen-seite-5.png"},
        {"title": "Reisen - Seite 6", "file": "reisen-seite-6.png"},
        {"title": "Reisen - Seite 7", "file": "reisen-seite-7.png"},
        {"title": "Reisen - Seite 8", "file": "reisen-seite-8.png"},
    ]
    
    # Clear existing rules (for testing)
    await db.wiki_rules.delete_many({})
    print("Cleared existing rules")
    
    # Insert rules in alphabetical order
    for i, rule in enumerate(rules):
        file_path = wiki_dir / rule["file"]
        if file_path.exists():
            rule_doc = {
                'id': str(uuid.uuid4()),
                'title': rule["title"],
                'image_path': str(file_path),
                'order_index': i,
                'created_at': datetime.utcnow()
            }
            
            await db.wiki_rules.insert_one(rule_doc)
            print(f"✅ Imported: {rule['title']}")
        else:
            print(f"❌ File not found: {file_path}")
    
    print("\n📚 Import completed!")
    
    # Verify import
    count = await db.wiki_rules.count_documents({})
    print(f"Total rules in database: {count}")
    
    client.close()

if __name__ == "__main__":
    asyncio.run(import_rules())