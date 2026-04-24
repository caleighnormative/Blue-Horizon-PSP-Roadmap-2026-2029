from datetime import datetime

from pydantic import BaseModel, ConfigDict


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str
    fullName: str | None = None
    imageUrl: str | None = None
    createdAt: datetime
    updatedAt: datetime
