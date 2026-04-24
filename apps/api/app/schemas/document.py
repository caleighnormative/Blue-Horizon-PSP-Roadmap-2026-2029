import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.document import UploadStatus


class DocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    userId: str
    orgId: str | None = None
    title: str | None = None
    filename: str | None = None
    filesize: int | None = None
    mimeType: str | None = None
    key: str | None = None
    uploadStatus: UploadStatus
    failureReason: str | None = None
    processedAt: datetime | None = None
    createdAt: datetime
    updatedAt: datetime


class DocumentUpdate(BaseModel):
    uploadStatus: UploadStatus | None = None
    content: str | None = None
    failureReason: str | None = None
    processedAt: datetime | None = None
