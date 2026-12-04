"""Audit model and append-only migration tests."""

from uuid import uuid4

import pytest

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory

import app.careers
import app.crm_models
import app.pm_models
import app.content

from app.inquiries import Base
from app.audit_models import AuditEvent


@pytest.fixture
def database():

    engine = create_engine("sqlite://")

    Base.metadata.create_all(engine)

    try:
        yield engine
    finally:
        engine.dispose()


def make_event(**changes):

    data = {
        "actor_id": uuid4(),
        "actor_role": "admin",
        "category": "crm",
        "action": "created",
        "entity_type": "lead",
        "entity_id": uuid4(),
        "outcome": "success",
    }

    data.update(changes)

    return AuditEvent(**data)


def test_create_audit_event(database):

    with Session(database) as session:

        event = make_event()

        session.add(event)
        session.commit()

        assert event.id is not None
        assert event.request_id is not None
        assert event.created_at is not None
        assert event.category == "crm"


@pytest.mark.parametrize(
    "field,value",
    [
        ("category", "invalid"),
        ("outcome", "invalid"),
        ("actor_role", "invalid"),
        ("action", "invalid"),
        ("entity_type", "invalid"),
        ("actor_id", None),
        ("actor_role", "anonymous"),
        ("actor_role", "system"),
        ("actor_role", "unknown"),
    ],
)
def test_invalid_event_rejected(database, field, value):

    with Session(database) as session:

        session.add(make_event(**{field: value}))

        with pytest.raises(IntegrityError):
            session.commit()

        session.rollback()


@pytest.mark.parametrize(
    "role", ["anonymous", "system", "unknown"]
)
def test_nonidentified_actor(database, role):

    with Session(database) as session:

        event = make_event(
            actor_id=None,
            actor_role=role,
        )

        session.add(event)
        session.commit()

        assert event.actor_id is None


def test_audit_update_rejected(database):

    with Session(database) as session:

        event = make_event()

        session.add(event)
        session.commit()

        event.outcome = "failure"

        with pytest.raises(ValueError, match="append-only"):
            session.commit()

        session.rollback()


def test_audit_delete_rejected(database):

    with Session(database) as session:

        event = make_event()

        session.add(event)
        session.commit()

        session.delete(event)

        with pytest.raises(ValueError, match="append-only"):
            session.commit()

        session.rollback()


def test_audit_indexes(database):

    indexes = {
        item["name"]
        for item in inspect(database).get_indexes("audit_events")
    }

    assert len(indexes) == 6


def test_no_sensitive_free_text_columns(database):

    columns = {
        item["name"]
        for item in inspect(database).get_columns("audit_events")
    }

    assert columns == {
        "id", "actor_id", "actor_role",
        "category", "action", "entity_type",
        "entity_id", "outcome", "request_id", "created_at",
    }


def test_single_migration_head():

    script = ScriptDirectory.from_config(
        Config("alembic.ini")
    )

    heads = script.get_heads()
    assert len(heads) == 1, (
        f"Expected one migration head, found {heads}"
    )

    revision = script.get_revision("0007_audit_logs")

    assert revision.down_revision == "0006_merge_content_pm"


@pytest.fixture
def migrated_database(tmp_path, monkeypatch):

    from app import inquiries

    engine = create_engine(
        f"sqlite:///{tmp_path / 'audit.db'}"
    )

    monkeypatch.setattr(inquiries, "engine", engine)

    config = Config("alembic.ini")

    command.upgrade(config, "0006_merge_content_pm")

    assert "audit_events" not in inspect(
        engine
    ).get_table_names()

    command.upgrade(config, "head")

    try:
        yield engine, config
    finally:
        engine.dispose()


def test_migration_schema(migrated_database):

    engine, config = migrated_database

    assert "audit_events" in inspect(
        engine
    ).get_table_names()

    command.check(config)


@pytest.mark.parametrize(
    "statement",
    [
        "UPDATE audit_events SET outcome = 'failure'",
        "DELETE FROM audit_events",
    ],
)
def test_migration_blocks_direct_mutation(
    migrated_database, statement
):

    engine, _ = migrated_database

    with Session(engine) as session:

        event = make_event()

        session.add(event)
        session.commit()

    with engine.begin() as conn:

        with pytest.raises(IntegrityError, match="append-only"):
            conn.execute(text(statement))

    with engine.connect() as conn:

        count = conn.execute(
            text("SELECT COUNT(*) FROM audit_events")
        ).scalar_one()

        assert count == 1


def test_empty_audit_downgrade(migrated_database):

    engine, config = migrated_database

    command.downgrade(
        config,
        "0006_merge_content_pm",
    )

    assert "audit_events" not in inspect(
        engine
    ).get_table_names()


def test_populated_audit_downgrade_denied(migrated_database):

    engine, config = migrated_database

    with Session(engine) as session:

        session.add(make_event())
        session.commit()

    with pytest.raises(RuntimeError, match="populated"):
        command.downgrade(
            config,
            "0006_merge_content_pm",
        )

    with engine.connect() as conn:

        count = conn.execute(
            text("SELECT COUNT(*) FROM audit_events")
        ).scalar_one()

        assert count == 1
