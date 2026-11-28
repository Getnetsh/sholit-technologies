from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func, or_, select, case
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app import inquiries
from app.crm_staff import (
    list_eligible_staff,
    eligible_staff_member,
)
from app.crm_models import Customer, Lead, LeadActivity, LEAD_STATUSES
from app.crm_security import (
    CRMPrincipal,
    require_crm_read,
    require_crm_write,
    require_crm_assignment,
)
from app.crm_schemas import (
    ActivityCreate,
    ActivityPage,
    ActivityResponse,
    CustomerPage,
    CustomerResponse,
    CRMSummary,
    LeadCreate,
    LeadAssignment,
    StaffPage,
    LeadUpdate,
    LeadDetailResponse,
    LeadPage,
    LeadPriority,
    LeadResponse,
    LeadStatus,
    PipelineCounts,
)
from app.audit_service import record_event


router = APIRouter(
    prefix="/api/v1/admin/crm",
    tags=["customer relationship management"],
)


PageNumber = Annotated[int, Query(ge=1, le=10000)]
PageSize = Annotated[int, Query(ge=1, le=100)]
SearchText = Annotated[str | None, Query(max_length=160)]


def storage_error():
    return HTTPException(
        503,
        "CRM storage is currently unavailable.",
    )


def search_pattern(value: str) -> str:
    escaped = (
        value.strip()
        .replace("!", "!!")
        .replace("%", "!%")
        .replace("_", "!_")
    )

    return f"%{escaped}%"


def paginate(
    session,
    model,
    filters,
    page,
    page_size,
):
    total = session.scalar(
        select(func.count())
        .select_from(model)
        .where(*filters)
    ) or 0

    records = session.scalars(
        select(model)
        .where(*filters)
        .order_by(
            model.created_at.desc(),
            model.id.desc(),
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return records, total


@router.get(
    "/leads",
    response_model=LeadPage,
    dependencies=[Depends(require_crm_read)],
)
def list_leads(
    response: Response,
    status: LeadStatus | None = None,
    priority: LeadPriority | None = None,
    customer_id: UUID | None = None,
    assigned_to: UUID | None = None,
    unassigned: bool | None = None,
    search: SearchText = None,
    page: PageNumber = 1,
    page_size: PageSize = 25,
) -> LeadPage:
    response.headers["Cache-Control"] = "no-store"

    if unassigned and assigned_to is not None:
        raise HTTPException(
            422,
            "Conflicting assignment filters.",
        )

    filters = []

    if status is not None:
        filters.append(Lead.status == status)

    if priority is not None:
        filters.append(Lead.priority == priority)

    if customer_id is not None:
        filters.append(Lead.customer_id == customer_id)

    if assigned_to is not None:
        filters.append(Lead.assigned_to == assigned_to)

    if unassigned is True:
        filters.append(Lead.assigned_to.is_(None))
    elif unassigned is False:
        filters.append(Lead.assigned_to.is_not(None))

    if search and search.strip():
        pattern = search_pattern(search)

        matching_customers = select(Customer.id).where(
            or_(
                Customer.name.ilike(pattern, escape="!"),
                Customer.email.ilike(pattern, escape="!"),
                Customer.company.ilike(pattern, escape="!"),
            )
        )

        filters.append(
            or_(
                Lead.title.ilike(pattern, escape="!"),
                Lead.customer_id.in_(matching_customers),
            )
        )

    try:
        with Session(inquiries.engine) as session:
            records, total = paginate(
                session,
                Lead,
                filters,
                page,
                page_size,
            )

            return LeadPage(
                items=[
                    LeadResponse.model_validate(record)
                    for record in records
                ],
                page=page,
                page_size=page_size,
                total=total,
                has_next_page=page * page_size < total,
            )

    except SQLAlchemyError:
        raise storage_error() from None


@router.get(
    "/leads/{lead_id}",
    response_model=LeadDetailResponse,
    dependencies=[Depends(require_crm_read)],
)
def get_lead(
    lead_id: UUID,
    response: Response,
) -> LeadDetailResponse:
    response.headers["Cache-Control"] = "no-store"

    try:
        with Session(inquiries.engine) as session:
            lead = session.get(Lead, lead_id)

            if lead is None:
                raise HTTPException(404, "Lead not found.")

            customer = (
                session.get(Customer, lead.customer_id)
                if lead.customer_id is not None
                else None
            )

            source_kind = None

            if lead.submission_id is not None:
                kind = session.scalar(
                    select(inquiries.Submission.kind)
                    .where(
                        inquiries.Submission.id
                        == lead.submission_id
                    )
                )

                if kind in {"contact", "project"}:
                    source_kind = kind

            return LeadDetailResponse(
                **LeadResponse.model_validate(
                    lead
                ).model_dump(),
                customer=(
                    CustomerResponse.model_validate(customer)
                    if customer is not None
                    else None
                ),
                source_kind=source_kind,
            )

    except SQLAlchemyError:
        raise storage_error() from None


@router.get(
    "/customers",
    response_model=CustomerPage,
    dependencies=[Depends(require_crm_read)],
)
def list_customers(
    response: Response,
    search: SearchText = None,
    page: PageNumber = 1,
    page_size: PageSize = 25,
) -> CustomerPage:
    response.headers["Cache-Control"] = "no-store"

    filters = []

    if search and search.strip():
        pattern = search_pattern(search)

        filters.append(
            or_(
                Customer.name.ilike(pattern, escape="!"),
                Customer.email.ilike(pattern, escape="!"),
                Customer.company.ilike(pattern, escape="!"),
            )
        )

    try:
        with Session(inquiries.engine) as session:
            records, total = paginate(
                session,
                Customer,
                filters,
                page,
                page_size,
            )

            return CustomerPage(
                items=[
                    CustomerResponse.model_validate(record)
                    for record in records
                ],
                page=page,
                page_size=page_size,
                total=total,
                has_next_page=page * page_size < total,
            )

    except SQLAlchemyError:
        raise storage_error() from None


@router.get(
    "/customers/{customer_id}",
    response_model=CustomerResponse,
    dependencies=[Depends(require_crm_read)],
)
def get_customer(
    customer_id: UUID,
    response: Response,
) -> CustomerResponse:
    response.headers["Cache-Control"] = "no-store"

    try:
        with Session(inquiries.engine) as session:
            customer = session.get(Customer, customer_id)

            if customer is None:
                raise HTTPException(
                    404,
                    "Customer not found.",
                )

            return CustomerResponse.model_validate(customer)

    except SQLAlchemyError:
        raise storage_error() from None


@router.get(
    "/leads/{lead_id}/activities",
    response_model=ActivityPage,
    dependencies=[Depends(require_crm_read)],
)
def list_activities(
    lead_id: UUID,
    response: Response,
    page: PageNumber = 1,
    page_size: PageSize = 25,
) -> ActivityPage:
    response.headers["Cache-Control"] = "no-store"

    try:
        with Session(inquiries.engine) as session:
            if session.get(Lead, lead_id) is None:
                raise HTTPException(404, "Lead not found.")

            records, total = paginate(
                session,
                LeadActivity,
                [LeadActivity.lead_id == lead_id],
                page,
                page_size,
            )

            return ActivityPage(
                items=[
                    ActivityResponse.model_validate(record)
                    for record in records
                ],
                page=page,
                page_size=page_size,
                total=total,
                has_next_page=page * page_size < total,
            )

    except SQLAlchemyError:
        raise storage_error() from None


@router.get(
    "/summary",
    response_model=CRMSummary,
    dependencies=[Depends(require_crm_read)],
)
def get_summary(
    response: Response,
) -> CRMSummary:
    response.headers["Cache-Control"] = "no-store"

    now = datetime.now(timezone.utc)

    is_open = Lead.status.notin_(("won", "lost"))

    try:
        with Session(inquiries.engine) as session:
            columns = [
                func.count(
                    case((Lead.status == status, 1))
                ).label(status)
                for status in LEAD_STATUSES
            ]

            customer_count = (
                select(func.count())
                .select_from(Customer)
                .scalar_subquery()
            )

            result = session.execute(
                select(
                    *columns,
                    func.count(Lead.id).label("total_leads"),
                    func.count(
                        case((Lead.assigned_to.is_(None), 1))
                    ).label("unassigned_leads"),
                    func.count(
                        case((
                            is_open
                            & Lead.next_follow_up_at.is_not(None)
                            & (Lead.next_follow_up_at < now),
                            1,
                        ))
                    ).label("overdue_follow_ups"),
                    customer_count.label("total_customers"),
                ).select_from(Lead)
            ).mappings().one()

            pipeline = {
                status: result[status]
                for status in LEAD_STATUSES
            }

            total = result["total_leads"]
            won = pipeline["won"]
            lost = pipeline["lost"]

            return CRMSummary(
                total_leads=total,
                total_customers=result["total_customers"],
                open_leads=total - won - lost,
                won_leads=won,
                lost_leads=lost,
                unassigned_leads=result["unassigned_leads"],
                overdue_follow_ups=result["overdue_follow_ups"],
                conversion_rate=(
                    round(won / total * 100, 2)
                    if total else 0.0
                ),
                pipeline=PipelineCounts(**pipeline),
                generated_at=now,
                timezone="UTC",
            )

    except SQLAlchemyError:
        raise storage_error() from None


@router.post(
    "/leads",
    response_model=LeadDetailResponse,
    status_code=201,
)
def create_lead(
    payload: LeadCreate,
    response: Response,
    principal: Annotated[
        CRMPrincipal,
        Depends(require_crm_write),
    ],
) -> LeadDetailResponse:
    response.headers["Cache-Control"] = "no-store"

    try:
        with Session(inquiries.engine) as session:
            with session.begin():
                customer = None

                if payload.customer_id is not None:
                    customer = session.get(
                        Customer,
                        payload.customer_id,
                    )

                    if customer is None:
                        raise HTTPException(
                            404,
                            "Customer not found.",
                        )

                elif payload.customer is not None:
                    customer = Customer(
                        **payload.customer.model_dump()
                    )

                    session.add(customer)
                    session.flush()
                    record_event(
                        session,
                        category='crm',
                        action='created',
                        entity_type='customer',
                        entity_id=customer.id,
                        principal=principal,
                    )

                lead = Lead(
                    submission_id=None,
                    customer_id=(
                        customer.id
                        if customer is not None
                        else None
                    ),
                    title=payload.title,
                    status="new",
                    priority=payload.priority,
                    assigned_to=None,
                    next_follow_up_at=(
                        payload.next_follow_up_at
                    ),
                )

                session.add(lead)
                session.flush()

                activity = LeadActivity(
                    lead_id=lead.id,
                    actor_id=principal.user_id,
                    activity_type="created",
                    description=(
                        "Lead manually created by "
                        "an authorized staff member."
                    ),
                )

                session.add(activity)
                session.flush()

                record_event(
                    session,
                    category='crm',
                    action='created',
                    entity_type='lead',
                    entity_id=lead.id,
                    principal=principal,
                )
                session.flush()
                result = LeadDetailResponse(
                    **LeadResponse.model_validate(
                        lead
                    ).model_dump(),
                    customer=(
                        CustomerResponse.model_validate(
                            customer
                        )
                        if customer is not None
                        else None
                    ),
                    source_kind=None,
                )

            return result

    except SQLAlchemyError:
        raise storage_error() from None


LEAD_TRANSITIONS = {
    "new": {"contacted", "lost"},
    "contacted": {"qualified", "lost"},
    "qualified": {"proposal_sent", "lost"},
    "proposal_sent": {"negotiation", "lost"},
    "negotiation": {"won", "lost"},
    "won": set(),
    "lost": set(),
}

CLOSED_STATUSES = frozenset({"won", "lost"})

REOPEN_ROLES = frozenset({"super_admin", "admin"})


def validate_status_transition(
    current: str,
    target: str,
    principal: CRMPrincipal,
) -> None:
    if current == target:
        return

    if current in CLOSED_STATUSES:
        if principal.role not in REOPEN_ROLES:
            raise HTTPException(
                403,
                "Only administrators can reopen closed leads.",
            )

        if target != "new":
            raise HTTPException(
                409,
                "Closed leads can only be reopened as new.",
            )

        return

    if target not in LEAD_TRANSITIONS[current]:
        raise HTTPException(
            409,
            "The requested lead status transition is not allowed.",
        )


def utc_datetime(value):
    if value is None:
        return None

    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)

    return value.astimezone(timezone.utc)


def activity_value(value):
    if isinstance(value, datetime):
        return utc_datetime(value).isoformat()

    if value is None:
        return "Not set"

    return str(value)


@router.patch(
    "/leads/{lead_id}",
    response_model=LeadResponse,
)
def update_lead(
    lead_id: UUID,
    payload: LeadUpdate,
    response: Response,
    principal: Annotated[
        CRMPrincipal,
        Depends(require_crm_write),
    ],
) -> LeadResponse:
    response.headers["Cache-Control"] = "no-store"

    try:
        with Session(inquiries.engine) as session:
            with session.begin():
                lead = session.scalar(
                    select(Lead)
                    .where(Lead.id == lead_id)
                    .with_for_update()
                )

                if lead is None:
                    raise HTTPException(
                        404,
                        "Lead not found.",
                    )

                changes = payload.model_dump(
                    exclude_unset=True
                )

                if "status" in changes:
                    validate_status_transition(
                        lead.status,
                        changes["status"],
                        principal,
                    )

                activity_types = {
                    "title": "title_changed",
                    "status": "status_changed",
                    "priority": "priority_changed",
                    "next_follow_up_at": "follow_up_changed",
                }

                changed = False

                for field, new_value in changes.items():
                    old_value = getattr(lead, field)

                    if field == "next_follow_up_at":
                        old_value = utc_datetime(old_value)
                        new_value = utc_datetime(new_value)

                    if old_value == new_value:
                        continue

                    setattr(lead, field, new_value)

                    session.add(
                        LeadActivity(
                            lead_id=lead.id,
                            actor_id=principal.user_id,
                            activity_type=activity_types[field],
                            description=(
                                f"{field}: "
                                f"{activity_value(old_value)} "
                                f"-> {activity_value(new_value)}"
                            ),
                        )
                    )

                    record_event(
                        session,
                        category='crm',
                        action='status_changed' if field == 'status' else 'updated',
                        entity_type='lead',
                        entity_id=lead.id,
                        principal=principal,
                    )
                    changed = True

                if changed:
                    lead.updated_at = datetime.now(
                        timezone.utc
                    )

                session.flush()

                result = LeadResponse.model_validate(
                    lead
                )

            return result

    except SQLAlchemyError:
        raise storage_error() from None


@router.get(
    "/staff",
    response_model=StaffPage,
    dependencies=[Depends(require_crm_assignment)],
)
def list_staff(
    response: Response,
    page: PageNumber = 1,
    page_size: PageSize = 25,
) -> StaffPage:
    response.headers["Cache-Control"] = "no-store"

    try:
        with Session(inquiries.engine) as session:
            records, total = list_eligible_staff(
                session,
                page,
                page_size,
            )

            return StaffPage(
                items=records,
                page=page,
                page_size=page_size,
                total=total,
                has_next_page=page * page_size < total,
            )

    except SQLAlchemyError:
        raise storage_error() from None


@router.patch(
    "/leads/{lead_id}/assignment",
    response_model=LeadResponse,
)
def assign_lead(
    lead_id: UUID,
    payload: LeadAssignment,
    response: Response,
    principal: Annotated[
        CRMPrincipal,
        Depends(require_crm_assignment),
    ],
) -> LeadResponse:
    response.headers["Cache-Control"] = "no-store"

    try:
        with Session(inquiries.engine) as session:
            with session.begin():
                lead = session.scalar(
                    select(Lead)
                    .where(Lead.id == lead_id)
                    .with_for_update()
                )

                if lead is None:
                    raise HTTPException(
                        404,
                        "Lead not found.",
                    )

                target = payload.assigned_to

                if target is not None:
                    staff = eligible_staff_member(
                        session,
                        target,
                    )

                    if staff is None:
                        raise HTTPException(
                            422,
                            "Selected staff account is not eligible.",
                        )

                previous = lead.assigned_to

                if previous != target:
                    lead.assigned_to = target
                    record_event(
                        session,
                        category='crm',
                        action='assigned' if target is not None else 'unassigned',
                        entity_type='lead',
                        entity_id=lead.id,
                        principal=principal,
                    )


                    lead.updated_at = datetime.now(
                        timezone.utc
                    )

                    session.add(
                        LeadActivity(
                            lead_id=lead.id,
                            actor_id=principal.user_id,
                            activity_type="assignment_changed",
                            description=(
                                "Assigned staff: "
                                f"{activity_value(previous)} "
                                f"-> {activity_value(target)}"
                            ),
                        )
                    )

                session.flush()

                result = LeadResponse.model_validate(
                    lead
                )

            return result

    except SQLAlchemyError:
        raise storage_error() from None


@router.post(
    "/leads/{lead_id}/activities",
    response_model=ActivityResponse,
    status_code=201,
)
def create_activity(
    lead_id: UUID,
    payload: ActivityCreate,
    response: Response,
    principal: Annotated[
        CRMPrincipal,
        Depends(require_crm_write),
    ],
) -> ActivityResponse:
    response.headers["Cache-Control"] = "no-store"

    try:
        with Session(inquiries.engine) as session:
            with session.begin():
                lead = session.scalar(
                    select(Lead)
                    .where(Lead.id == lead_id)
                    .with_for_update()
                )

                if lead is None:
                    raise HTTPException(
                        404,
                        "Lead not found.",
                    )

                activity = LeadActivity(
                    lead_id=lead.id,
                    actor_id=principal.user_id,
                    activity_type=payload.activity_type,
                    description=payload.description,
                )

                session.add(activity)

                lead.updated_at = datetime.now(
                    timezone.utc
                )

                session.flush()

                record_event(
                    session,
                    category='crm',
                    action='created',
                    entity_type='lead_activity',
                    entity_id=activity.id,
                    principal=principal,
                )
                session.flush()
                result = ActivityResponse.model_validate(
                    activity
                )

            return result

    except SQLAlchemyError:
        raise storage_error() from None
