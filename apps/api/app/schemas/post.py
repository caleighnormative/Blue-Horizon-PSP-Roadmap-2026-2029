import uuid

from pydantic import BaseModel, ConfigDict


class PostOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    userId: str
    orgId: str | None = None
    title: str | None = None
    text: str | None = None
    url: str | None = None
    hasCleanContent: bool
