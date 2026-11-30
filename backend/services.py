"""Service container wiring all backend OOP components together."""

from __future__ import annotations

from dataclasses import dataclass

from .config import DB_PATH, RL_POLICY_PATH, UPLOAD_DIR, VECTOR_STORE_DIR, ensure_directories
from .dashboard_service import DashboardService
from .db_manager import DatabaseManager
from .inbox_service import InboxService
from .ocr_service import GradeOCRService
from .quiz_generator import QuizGenerator
from .rag_store import SubjectRagStore
from .risk_engine import RiskPredictor
from .rl_engine import InterventionRLAgent
from .seed_data import DemoSeeder
from .tutor_service import TutorService


@dataclass
class AppServices:
    db: DatabaseManager
    seeder: DemoSeeder
    risk_engine: RiskPredictor
    rl_agent: InterventionRLAgent
    ocr_service: GradeOCRService
    rag_store: SubjectRagStore
    tutor_service: TutorService
    quiz_generator: QuizGenerator
    inbox_service: InboxService
    dashboard_service: DashboardService


def create_services() -> AppServices:
    """Initialize SQLite schema, seed demo records, train RF, and load RL policy."""
    ensure_directories()
    db = DatabaseManager(DB_PATH)
    db.init_schema()
    seeder = DemoSeeder(db)
    seeder.seed_if_empty()

    risk_engine = RiskPredictor(db)
    risk_engine.train_from_db()

    rl_agent = InterventionRLAgent(db, RL_POLICY_PATH)
    ocr_service = GradeOCRService(db)
    rag_store = SubjectRagStore(db, VECTOR_STORE_DIR, UPLOAD_DIR)
    tutor_service = TutorService(db, rag_store)
    quiz_generator = QuizGenerator(db, tutor_service)
    inbox_service = InboxService(db, risk_engine, rl_agent)
    dashboard_service = DashboardService(db, risk_engine, rl_agent, inbox_service)

    return AppServices(
        db=db,
        seeder=seeder,
        risk_engine=risk_engine,
        rl_agent=rl_agent,
        ocr_service=ocr_service,
        rag_store=rag_store,
        tutor_service=tutor_service,
        quiz_generator=quiz_generator,
        inbox_service=inbox_service,
        dashboard_service=dashboard_service,
    )
