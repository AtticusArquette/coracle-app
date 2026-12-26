"""Admin commands, run inside the API container:

docker compose exec api python -m app.cli reset-password their-username
docker compose exec api python -m app.cli set-plan their-username pro
"""

import argparse
import getpass
import sys

from sqlmodel import Session, select

from app.db import get_engine
from app.models import PasswordChange, Plan, User
from app.security import hash_password


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    commands = parser.add_subparsers(dest="command", required=True)
    reset = commands.add_parser("reset-password", help="set a new password (asks for it)")
    reset.add_argument("username")
    plan = commands.add_parser("set-plan", help="commercial edition: change someone's plan")
    plan.add_argument("username")
    plan.add_argument("plan", choices=[p.value for p in Plan])
    args = parser.parse_args(argv)

    with Session(get_engine()) as session:
        user = session.exec(select(User).where(User.username == args.username.lower())).first()
        if user is None:
            print(f"No account for {args.username}", file=sys.stderr)
            return 1
        if args.command == "reset-password":
            # getpass: typed without echo, and never in your shell history.
            password = getpass.getpass("New password: ")
            PasswordChange(current_password="", new_password=password)  # same rules as in Settings
            user.password_hash = hash_password(password)
            user.token_version += 1
        else:
            user.plan = Plan(args.plan)
        session.add(user)
        session.commit()
    print("Done")
    return 0


if __name__ == "__main__":
    sys.exit(main())
