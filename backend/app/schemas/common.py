"""Standard error envelope, pagination envelope, and pagination query params."""

from pydantic import BaseModel, Field


class ErrorDetail(BaseModel):
    field: str
    issue: str


class ErrorBody(BaseModel):
    code: str
    message: str
    details: list[ErrorDetail] = Field(default_factory=list)


class ErrorResponse(BaseModel):
    error: ErrorBody


class Page[T](BaseModel):
    items: list[T]
    page: int = Field(ge=1)
    page_size: int = Field(ge=1, le=100)
    total: int = Field(ge=0)
    pages: int = Field(ge=0)


class PaginationParams[T](BaseModel):
    """Inject with `Annotated[PaginationParams, Depends()]` on list endpoints."""

    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size

    def build_page(self, items: list[T], total: int) -> Page[T]:
        pages = (total + self.page_size - 1) // self.page_size if total else 0
        return Page(
            items=items,
            page=self.page,
            page_size=self.page_size,
            total=total,
            pages=pages,
        )
