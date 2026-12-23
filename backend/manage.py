"""Management CLI for LuminaVault (initialize DB, create user account)."""

from __future__ import annotations

import argparse
import getpass
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.config import Config
from backend.models import User, db_session, get_session, init_db
from backend.security import (
    hash_password,
    validate_email,
    validate_password_strength,
    validate_username,
)


def cmd_init_db() -> None:
    init_db(Config.SQLALCHEMY_DATABASE_URI)
    print(f"Database initialized: {Config.SQLALCHEMY_DATABASE_URI}")


def cmd_create_user(args: argparse.Namespace) -> None:
    init_db(Config.SQLALCHEMY_DATABASE_URI)
    username = args.username or input("Username: ").strip()
    if err := validate_username(username):
        sys.exit(f"Error: {err}")

    full_name = args.full_name or input("Full Name: ").strip()
    if not full_name:
        sys.exit("Error: Full name is required.")

    email = (args.email or input("Email: ").strip()).lower()
    if err := validate_email(email):
        sys.exit(f"Error: {err}")

    phone = args.phone if args.phone is not None else input("Phone Number (optional): ").strip()
    address = args.address if args.address is not None else input("Address (optional): ").strip()
    password = args.password or getpass.getpass("Password: ")
    if err := validate_password_strength(password):
        sys.exit(f"Error: {err}")

    db = get_session()
    try:
        if db.query(User).filter(User.username == username).first():
            sys.exit(f'Error: Username "{username}" already exists.')
        if db.query(User).filter(User.email == email).first():
            sys.exit(f'Error: Email "{email}" already exists.')

        user = User(
            full_name=full_name,
            username=username,
            password_hash=hash_password(password, rounds=Config.BCRYPT_ROUNDS),
            phone_number=phone,
            email=email,
            address=address,
            storage_quota_bytes=Config.DEFAULT_STORAGE_QUOTA_BYTES,
        )
        db.add(user)
        db.commit()
        print(f'User "{username}" created successfully (user_id={user.user_id}).')
    finally:
        if db_session is not None:
            db_session.remove()


def main() -> None:
    parser = argparse.ArgumentParser(description="LuminaVault management utility")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("init-db", help="Create database tables")

    cu = sub.add_parser("create-user", help="Create a new authorized customer account")
    cu.add_argument("--username")
    cu.add_argument("--full-name", dest="full_name")
    cu.add_argument("--email")
    cu.add_argument("--phone", default=None)
    cu.add_argument("--address", default=None)
    cu.add_argument("--password")

    args = parser.parse_args()
    if args.command == "init-db":
        cmd_init_db()
    elif args.command == "create-user":
        cmd_create_user(args)


if __name__ == "__main__":
    main()
