"""Database models for users, exercises, routines, workouts, body measurements, feedback, push and the
week plan."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    false,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship

from gym_tracker.db import Base


class User(Base):
    __tablename__ = "users"
    # Nicknames are unique regardless of case, so "Tigre" and "tigre" cannot both exist.
    __table_args__ = (Index("uq_users_nickname_lower", func.lower(text("nickname")), unique=True),)

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(320), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    # A TrainingGoal; null until the user picks one, and meanwhile the general advice applies.
    goal: Mapped[str | None] = mapped_column(String(20))
    # A Sex, private: it only picks the population a lift is compared with. Null compares with all.
    sex: Mapped[str | None] = mapped_column(String(10))
    # The name the app greets the user by; null until they pick one, never the email.
    nickname: Mapped[str | None] = mapped_column(String(20))
    # Training blocks (analysis/mesocycle.py): their length in weeks and the Monday the first began.
    # Both null without blocks; they are set and cleared together.
    block_weeks: Mapped[int | None] = mapped_column(SmallInteger)
    block_started_on: Mapped[date | None] = mapped_column(Date)
    # The bar and plates of the user's gym, for the plate calculator (plates.py). Null reads as the
    # defaults: an Olympic bar and the usual plates.
    bar_kg: Mapped[Decimal | None] = mapped_column(Numeric(4, 2))
    plates_kg: Mapped[list[Decimal] | None] = mapped_column(ARRAY(Numeric(5, 2)))
    # The last day the account used the app, to tell active accounts from abandoned ones. Only the
    # day, never the time; null until the first visit since it is recorded.
    last_seen_on: Mapped[date | None] = mapped_column(Date)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Exercise(Base):
    """An exercise from the shared catalog (``user_id`` is null) or created by a user."""

    __tablename__ = "exercises"
    __table_args__ = (UniqueConstraint("user_id", "slug", postgresql_nulls_not_distinct=True),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    slug: Mapped[str] = mapped_column(String(100))
    name: Mapped[str] = mapped_column(String(100))
    muscle_group: Mapped[str] = mapped_column(String(40))
    secondary_muscles: Mapped[list[str]] = mapped_column(ARRAY(String(40)), server_default=text("'{}'"))
    equipment: Mapped[str | None] = mapped_column(String(40))

    @property
    def is_custom(self) -> bool:
        return self.user_id is not None


class Routine(Base):
    __tablename__ = "routines"
    __table_args__ = (UniqueConstraint("user_id", "name"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(100))
    description: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    exercises: Mapped[list[RoutineExercise]] = relationship(
        back_populates="routine", cascade="all, delete-orphan", order_by="RoutineExercise.position"
    )


class RoutineExercise(Base):
    """An exercise slot in a routine, with its planned sets."""

    __tablename__ = "routine_exercises"
    __table_args__ = (UniqueConstraint("routine_id", "position"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    routine_id: Mapped[int] = mapped_column(ForeignKey("routines.id", ondelete="CASCADE"))
    exercise_id: Mapped[int] = mapped_column(ForeignKey("exercises.id", ondelete="RESTRICT"), index=True)
    position: Mapped[int]
    # Done in a superset with the exercise after it: their sets alternate, resting after the round.
    # Several in a row make a circuit. The last exercise of a routine never has one.
    superset_with_next: Mapped[bool] = mapped_column(default=False, server_default=false())

    routine: Mapped[Routine] = relationship(back_populates="exercises")
    exercise: Mapped[Exercise] = relationship()
    sets: Mapped[list[RoutineSet]] = relationship(
        back_populates="routine_exercise", cascade="all, delete-orphan", order_by="RoutineSet.set_number"
    )


class RoutineSet(Base):
    """One planned set of a routine exercise; every target is optional."""

    __tablename__ = "routine_sets"
    __table_args__ = (
        UniqueConstraint("routine_exercise_id", "set_number"),
        CheckConstraint("set_number > 0", name="set_number_positive"),
        CheckConstraint("target_reps > 0", name="target_reps_positive"),
        CheckConstraint("target_weight_kg >= 0", name="target_weight_non_negative"),
        CheckConstraint("target_rpe BETWEEN 1 AND 10", name="target_rpe_range"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    routine_exercise_id: Mapped[int] = mapped_column(ForeignKey("routine_exercises.id", ondelete="CASCADE"))
    set_number: Mapped[int]
    target_reps: Mapped[int | None]
    target_weight_kg: Mapped[Decimal | None] = mapped_column(Numeric(6, 2))
    target_rpe: Mapped[Decimal | None] = mapped_column(Numeric(3, 1))

    routine_exercise: Mapped[RoutineExercise] = relationship(back_populates="sets")


class Workout(Base):
    """A training session, optionally started from a routine."""

    __tablename__ = "workouts"
    __table_args__ = (
        CheckConstraint("ended_at IS NULL OR ended_at >= started_at", name="ended_after_started"),
        UniqueConstraint("user_id", "client_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    routine_id: Mapped[int | None] = mapped_column(ForeignKey("routines.id", ondelete="SET NULL"), index=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    notes: Mapped[str | None] = mapped_column(Text)
    # Chosen by the device that logged the workout, so sending it again cannot save it twice.
    client_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)

    sets: Mapped[list[WorkoutSet]] = relationship(
        back_populates="workout", cascade="all, delete-orphan", order_by="WorkoutSet.id"
    )


class WorkoutSet(Base):
    """One performed set. ``set_number`` counts per exercise within the workout."""

    __tablename__ = "workout_sets"
    __table_args__ = (
        UniqueConstraint("workout_id", "exercise_id", "set_number"),
        CheckConstraint("set_number > 0", name="set_number_positive"),
        CheckConstraint("reps >= 0", name="reps_non_negative"),
        CheckConstraint("weight_kg >= 0", name="weight_non_negative"),
        CheckConstraint("rpe BETWEEN 1 AND 10", name="rpe_range"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    workout_id: Mapped[int] = mapped_column(ForeignKey("workouts.id", ondelete="CASCADE"))
    exercise_id: Mapped[int] = mapped_column(ForeignKey("exercises.id", ondelete="RESTRICT"), index=True)
    set_number: Mapped[int]
    reps: Mapped[int]
    weight_kg: Mapped[Decimal] = mapped_column(Numeric(6, 2))
    rpe: Mapped[Decimal | None] = mapped_column(Numeric(3, 1))
    is_warmup: Mapped[bool] = mapped_column(default=False, server_default=false())

    workout: Mapped[Workout] = relationship(back_populates="sets")
    exercise: Mapped[Exercise] = relationship()


class BodyMeasurement(Base):
    """Body weight and circumferences, at most one entry per day."""

    __tablename__ = "body_measurements"
    __table_args__ = (
        UniqueConstraint("user_id", "measured_on"),
        CheckConstraint("weight_kg > 0", name="weight_positive"),
        CheckConstraint("body_fat_pct BETWEEN 0 AND 100", name="body_fat_pct_range"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    measured_on: Mapped[date] = mapped_column(Date)
    weight_kg: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    body_fat_pct: Mapped[Decimal | None] = mapped_column(Numeric(4, 1))
    waist_cm: Mapped[Decimal | None] = mapped_column(Numeric(5, 1))
    chest_cm: Mapped[Decimal | None] = mapped_column(Numeric(5, 1))
    arm_cm: Mapped[Decimal | None] = mapped_column(Numeric(5, 1))
    thigh_cm: Mapped[Decimal | None] = mapped_column(Numeric(5, 1))
    notes: Mapped[str | None] = mapped_column(Text)


class PasswordResetToken(Base):
    """A single-use link to choose a new password. Only a hash of the emailed token is stored."""

    __tablename__ = "password_reset_tokens"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Feedback(Base):
    """A comment sent from the app, read by the developer with ``gym-admin feedback``."""

    __tablename__ = "feedback"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    message: Mapped[str] = mapped_column(Text)
    # The screen it was sent from, e.g. "/entrenar", to know what the comment is about.
    page: Mapped[str | None] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class PushSubscription(Base):
    """A device that accepted notifications: where its push service listens and the keys to encrypt for it."""

    __tablename__ = "push_subscriptions"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    endpoint: Mapped[str] = mapped_column(Text, unique=True)
    p256dh: Mapped[str] = mapped_column(String(200))
    auth: Mapped[str] = mapped_column(String(100))
    # The rest being timed for this device. A newer rest, or "Ya estoy listo", replaces or clears it,
    # so the request still waiting on the old one wakes up to find it gone and sends nothing.
    rest_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class PlannedDay(Base):
    """A training day of the user's usual week: a routine, or a free workout when it has none.

    Days without a row are rest days.
    """

    __tablename__ = "planned_days"
    __table_args__ = (
        UniqueConstraint("user_id", "weekday"),
        CheckConstraint("weekday BETWEEN 0 AND 6", name="weekday_range"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    # Monday is 0, as in Python's ``date.weekday()``.
    weekday: Mapped[int] = mapped_column(SmallInteger)
    # Deleting the routine leaves the day as a free workout.
    routine_id: Mapped[int | None] = mapped_column(ForeignKey("routines.id", ondelete="SET NULL"), index=True)


class PlanChange(Base):
    """What one date holds instead of the usual week: another routine, a free workout or rest."""

    __tablename__ = "plan_changes"
    __table_args__ = (
        UniqueConstraint("user_id", "on_date"),
        CheckConstraint("(kind = 'routine') = (routine_id IS NOT NULL)", name="routine_matches_kind"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    on_date: Mapped[date] = mapped_column(Date)
    # A PlanKind.
    kind: Mapped[str] = mapped_column(String(10))
    # Deleting the routine drops the change, and the date follows the usual week again.
    routine_id: Mapped[int | None] = mapped_column(ForeignKey("routines.id", ondelete="CASCADE"), index=True)


class ExerciseNote(Base):
    """What someone wants to remember about an exercise each time: a seat height, a grip, a twinge.

    One note per person and exercise, kept until they change it.
    """

    __tablename__ = "exercise_notes"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    exercise_id: Mapped[int] = mapped_column(ForeignKey("exercises.id", ondelete="CASCADE"), primary_key=True)
    text: Mapped[str] = mapped_column(String(200))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
