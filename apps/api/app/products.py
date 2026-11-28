from datetime import datetime, timezone
from typing import Annotated, Literal
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException, Path, Response
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator
from sqlalchemy import JSON, Boolean, DateTime, Integer, String, Text, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Mapped, Session, mapped_column

from app import inquiries
from app.admin import bearer, verified_role

router = APIRouter(prefix="/api/v1", tags=["products"])
Slug = Annotated[str, Path(min_length=1, max_length=80, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")]
Availability = Literal["active", "beta", "coming_soon", "maintenance", "unavailable"]


class Product(inquiries.Base):
    __tablename__ = "products"

    slug: Mapped[str] = mapped_column(String(80), primary_key=True)
    name: Mapped[str] = mapped_column(String(160))
    sholit_domain: Mapped[str] = mapped_column(String(253))
    destination_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    category: Mapped[str | None] = mapped_column(String(80), nullable=True)
    tagline: Mapped[str | None] = mapped_column(String(200), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    audience: Mapped[str | None] = mapped_column(String(500), nullable=True)
    benefits: Mapped[list[str]] = mapped_column(JSON, default=list)
    logo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    logo_alt: Mapped[str | None] = mapped_column(String(200), nullable=True)
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    image_alt: Mapped[str | None] = mapped_column(String(200), nullable=True)
    availability: Mapped[str | None] = mapped_column(String(24), nullable=True)
    external_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    landing_page_available: Mapped[bool] = mapped_column(Boolean, default=False)
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    published: Mapped[bool] = mapped_column(Boolean, default=False)
    archived: Mapped[bool] = mapped_column(Boolean, default=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class ProductInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: inquiries.ShortText
    sholit_domain: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=253, pattern=r"^[a-z0-9.-]+$")]
    destination_url: Annotated[str, StringConstraints(strip_whitespace=True, min_length=8, max_length=500)] | None = None
    category: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)] | None = None
    tagline: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)] | None = None
    description: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)] | None = None
    audience: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)] | None = None
    benefits: list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=240)]] = Field(default_factory=list)
    logo_url: Annotated[str, StringConstraints(strip_whitespace=True, min_length=8, max_length=500)] | None = None
    logo_alt: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)] | None = None
    image_url: Annotated[str, StringConstraints(strip_whitespace=True, min_length=8, max_length=500)] | None = None
    image_alt: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)] | None = None
    availability: Availability | None = None
    external_enabled: bool = True
    landing_page_available: bool = False
    verified: bool = False
    published: bool = False
    sort_order: int = Field(default=0, ge=0, le=100000)

    @field_validator("benefits")
    @classmethod
    def limit_benefits(cls, values: list[str]) -> list[str]:
        if len(values) > 12:
            raise ValueError("At most 12 benefits are allowed.")
        return values


class ProductView(ProductInput):
    slug: str
    archived: bool = False
    updated_at: datetime


class ProductPage(BaseModel):
    items: list[ProductView]


INITIAL_PRODUCTS = (
    ("dagu", "Dagu", "dagu.sholit.com", "https://dagu.sholit.com"),
    ("yeneta", "Yeneta", "yeneta.sholit.com", "https://yeneta.sholit.com"),
    ("yeneguday", "Yeneguday", "yeneguday.sholit.com", "https://yeneguday.sholit.com"),
    ("melaex", "Melaex", "melaex.sholit.com", "https://melaex.sholit.com"),
    ("zmove", "Zmove", "zmove.sholit.com", "https://zmove.sholit.com"),
    ("zflow", "Zflow", "zflow.sholit.com", "https://zflow.sholit.com"),
    ("afalig", "Afalig", "afalig.sholit.com", "https://afalig.com"),
    ("sholgo", "SholGo", "sholgo.sholit.com", "https://sholgo.sholit.com"),
)


def seed_initial_products() -> None:
    with Session(inquiries.engine) as session, session.begin():
        if session.scalar(select(Product.slug).limit(1)) is not None:
            return
        now = datetime.now(timezone.utc)
        session.add_all([
            Product(slug=slug, name=name, sholit_domain=domain, destination_url=destination, benefits=[], availability=None,
                    landing_page_available=slug in {"dagu", "melaex", "afalig", "yeneguday", "yeneta", "zmove", "zflow"},
                    external_enabled=slug != "yeneguday", verified=False, published=True, sort_order=index, updated_at=now)
            for index, (slug, name, domain, destination) in enumerate(INITIAL_PRODUCTS)
        ])


def product_admin(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> str:
    role = verified_role(credentials)
    if role not in {"super_admin", "admin"}:
        raise HTTPException(403, "Your role does not allow product registry access.")
    return role


def approved_destination(slug: str, domain: str, value: str | None) -> None:
    normalized_domain = domain.lower().rstrip(".")
    if normalized_domain != f"{slug}.sholit.com":
        raise HTTPException(422, "Use an approved Sholit product subdomain.")
    if value is None:
        return
    parsed = urlparse(value)
    try:
        port = parsed.port
    except ValueError:
        raise HTTPException(422, "Destination URL is invalid.") from None
    allowed_host = "afalig.com" if slug == "afalig" else normalized_domain
    if (
        parsed.scheme != "https"
        or parsed.hostname is None
        or parsed.hostname.lower().rstrip(".") != allowed_host
        or parsed.username is not None
        or parsed.password is not None
        or port not in (None, 443)
        or parsed.query
        or parsed.fragment
    ):
        raise HTTPException(422, "Destination URL does not match this product's approved HTTPS domain.")


def view(row: Product) -> ProductView:
    return ProductView.model_validate(row, from_attributes=True)


@router.get("/products", response_model=ProductPage)
def list_products() -> ProductPage:
    query = select(Product).where(Product.published.is_(True), Product.archived.is_(False)).order_by(Product.sort_order, Product.name)
    try:
        with Session(inquiries.engine) as session:
            return ProductPage(items=[view(row) for row in session.scalars(query).all()])
    except SQLAlchemyError:
        raise HTTPException(503, "Product registry is unavailable.") from None


@router.get("/products/{slug}", response_model=ProductView)
def get_product(slug: Slug) -> ProductView:
    try:
        with Session(inquiries.engine) as session:
            row = session.get(Product, slug)
            if row is None or not row.published or row.archived:
                raise HTTPException(404, "Product not found.")
            return view(row)
    except SQLAlchemyError:
        raise HTTPException(503, "Product registry is unavailable.") from None


@router.get("/admin/products", response_model=ProductPage, dependencies=[Depends(product_admin)])
def list_admin_products(response: Response) -> ProductPage:
    response.headers["Cache-Control"] = "no-store"
    try:
        with Session(inquiries.engine) as session:
            rows = session.scalars(select(Product).order_by(Product.sort_order, Product.name)).all()
            return ProductPage(items=[view(row) for row in rows])
    except SQLAlchemyError:
        raise HTTPException(503, "Product registry is unavailable.") from None


@router.put("/admin/products/{slug}", response_model=ProductView)
def save_product(
    slug: Slug,
    data: ProductInput,
    role: Annotated[str, Depends(product_admin)],
) -> ProductView:
    if data.verified and role != "super_admin":
        raise HTTPException(403, "Only a super administrator can verify product details.")
    if slug == "yeneguday" and data.external_enabled:
        raise HTTPException(422, "External linking is disabled for this product in the public directory.")
    if data.landing_page_available and data.destination_url is None:
        raise HTTPException(422, "Products with a live landing page need an approved destination URL.")
    approved_destination(slug, data.sholit_domain, data.destination_url)
    if data.verified:
        if data.availability is None or not data.description:
            raise HTTPException(422, "Verified products need an approved description and availability.")
        if data.availability in {"active", "beta", "coming_soon"} and data.destination_url is None:
            raise HTTPException(422, "This availability state needs an approved destination URL.")
    for asset_url in (data.logo_url, data.image_url):
        if asset_url:
            parsed_asset = urlparse(asset_url)
            try:
                asset_port = parsed_asset.port
            except ValueError:
                raise HTTPException(422, "Product media URL is invalid.") from None
            if (
                parsed_asset.scheme != "https"
                or not parsed_asset.hostname
                or parsed_asset.username is not None
                or parsed_asset.password is not None
                or asset_port not in (None, 443)
                or parsed_asset.fragment
            ):
                raise HTTPException(422, "Product media URLs must use a safe HTTPS URL.")
    fields = data.model_dump()
    try:
        with Session(inquiries.engine) as session, session.begin():
            row = session.get(Product, slug)
            if row is None:
                row = Product(slug=slug)
                session.add(row)
            for field, value in fields.items():
                setattr(row, field, value)
            row.updated_at = datetime.now(timezone.utc)
            session.flush()
            return view(row)
    except SQLAlchemyError:
        raise HTTPException(503, "Product registry is unavailable.") from None


@router.delete("/admin/products/{slug}", status_code=204, dependencies=[Depends(product_admin)])
def delete_product(slug: Slug) -> Response:
    try:
        with Session(inquiries.engine) as session, session.begin():
            row = session.get(Product, slug)
            if row is not None:
                session.delete(row)
    except SQLAlchemyError:
        raise HTTPException(503, "Product registry is unavailable.") from None
    return Response(status_code=204)


@router.post("/admin/products/{slug}/archive", response_model=ProductView, dependencies=[Depends(product_admin)])
def archive_product(slug: Slug) -> ProductView:
    return set_archived(slug, True)


@router.post("/admin/products/{slug}/restore", response_model=ProductView, dependencies=[Depends(product_admin)])
def restore_product(slug: Slug) -> ProductView:
    return set_archived(slug, False)


def set_archived(slug: str, archived: bool) -> ProductView:
    try:
        with Session(inquiries.engine) as session, session.begin():
            row = session.get(Product, slug)
            if row is None:
                raise HTTPException(404, "Product not found.")
            row.archived = archived
            row.updated_at = datetime.now(timezone.utc)
            session.flush()
            return view(row)
    except SQLAlchemyError:
        raise HTTPException(503, "Product registry is unavailable.") from None
