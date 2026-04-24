import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class DocumentChunkOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    documentId: uuid.UUID
    userId: str
    orgId: str | None = None
    content: str
    createdAt: datetime
    updatedAt: datetime
    # embedding omitted from output — large and rarely needed in responses
