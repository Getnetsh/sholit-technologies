import re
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
from app.product_defaults import PRODUCT_CARD_DEFAULTS
from app.admin import bearer, verified_role

router = APIRouter(prefix="/api/v1", tags=["products"])
Slug = Annotated[str, Path(min_length=1, max_length=80, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")]
SITE_PATH = re.compile(r"/[A-Za-z0-9][A-Za-z0-9._/-]{0,250}")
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
    description_am: Mapped[str | None] = mapped_column(Text, nullable=True)
    tagline_am: Mapped[str | None] = mapped_column(String(200), nullable=True)
    category_am: Mapped[str | None] = mapped_column(String(80), nullable=True)
    benefits_am: Mapped[list[str] | None] = mapped_column(JSON, nullable=True, default=list)
    cta_label: Mapped[str | None] = mapped_column(String(80), nullable=True)
    cta_label_am: Mapped[str | None] = mapped_column(String(80), nullable=True)
    card_background: Mapped[str | None] = mapped_column(String(7), nullable=True)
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
    description_am: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)] | None = None
    tagline_am: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)] | None = None
    category_am: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)] | None = None
    benefits_am: list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=240)]] = Field(default_factory=list)
    cta_label: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)] | None = None
    cta_label_am: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)] | None = None
    card_background: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^#[0-9a-fA-F]{6}$")] | None = None
    external_enabled: bool = True
    landing_page_available: bool = False
    verified: bool = False
    published: bool = False
    sort_order: int = Field(default=0, ge=0, le=100000)

    @field_validator("benefits", "benefits_am", mode="before")
    @classmethod
    def limit_benefits(cls, values: list[str] | None) -> list[str]:
        values = values or []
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
                    **{"benefits_am": [], **PRODUCT_CARD_DEFAULTS.get(slug, {})},
                    landing_page_available=False, external_enabled=False,
                    verified=False, published=True, sort_order=index, updated_at=now)
            for index, (slug, name, domain, destination) in enumerate(INITIAL_PRODUCTS)
        ])


def product_admin(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> str:
    role = verified_role(credentials)
    if role not in {"super_admin", "admin"}:
        raise HTTPException(403, "Your role does not allow product registry access.")
    return role


def approved_destination(value: str | None) -> None:
    """Admins choose each product's address; only require a plain HTTPS link."""
    if value is None:
        return
    parsed = urlparse(value)
    try:
        parsed.port
    except ValueError:
        raise HTTPException(422, "Destination URL is invalid.") from None
    if parsed.scheme != "https" or not parsed.hostname or "." not in parsed.hostname:
        raise HTTPException(422, "Destination URL must be a full https:// address, such as https://yeneguday.sholit.com.")
    if parsed.username is not None or parsed.password is not None:
        raise HTTPException(422, "Destination URL must not contain a username or password.")


def view(row: Product) -> ProductView:
    return ProductView.model_validate(row, from_attributes=True)


def public_view(row: Product) -> ProductView:
    product = view(row)
    if product.verified:
        return product
    return product.model_copy(update={
        "destination_url": None,
        "external_enabled": False,
        "landing_page_available": False,
    })


@router.get("/products", response_model=ProductPage)
def list_products() -> ProductPage:
    query = select(Product).where(Product.published.is_(True), Product.archived.is_(False)).order_by(Product.sort_order, Product.name)
    try:
        with Session(inquiries.engine) as session:
            return ProductPage(items=[public_view(row) for row in session.scalars(query).all()])
    except SQLAlchemyError:
        raise HTTPException(503, "Product registry is unavailable.") from None


@router.get("/products/{slug}", response_model=ProductView)
def get_product(slug: Slug) -> ProductView:
    try:
        with Session(inquiries.engine) as session:
            row = session.get(Product, slug)
            if row is None or not row.published or row.archived:
                raise HTTPException(404, "Product not found.")
            return public_view(row)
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
    if role != "super_admin":
        try:
            with Session(inquiries.engine) as session:
                currently_verified = bool(session.scalar(select(Product.verified).where(Product.slug == slug)))
        except SQLAlchemyError:
            raise HTTPException(503, "Product registry is unavailable.") from None
        if data.verified != currently_verified:
            raise HTTPException(403, "Only a super administrator can change whether product details are verified.")
    if data.landing_page_available and data.destination_url is None:
        raise HTTPException(422, "Products with a live landing page need an approved destination URL.")
    approved_destination(data.destination_url)
    if data.verified:
        if data.availability is None or not data.description:
            raise HTTPException(422, "Verified products need an approved description and availability.")
        if data.availability in {"active", "beta", "coming_soon"} and data.destination_url is None:
            raise HTTPException(422, "This availability state needs an approved destination URL.")
    for asset_url in (data.logo_url, data.image_url):
        if asset_url and SITE_PATH.fullmatch(asset_url) and ".." not in asset_url:
            continue  # An uploaded image (/media/...) or one shipped with the site (/products/...).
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
                raise HTTPException(422, "Icon and picture must be an uploaded image or a full https:// address.")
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
