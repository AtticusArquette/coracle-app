"""The Claude connector, called the way Claude calls it: JSON-RPC over HTTP."""

import json

import pytest
from fastapi.testclient import TestClient

from app import main


@pytest.fixture
def call(client, pro, monkeypatch):
    monkeypatch.setattr(main, "migrate", lambda: None)  # the test database is already built
    key = client.post("/api/account/keys", json={"name": "Claude"}, headers=pro).json()["key"]

    # `with` runs the app's start-up code, which is what starts the MCP server.
    with TestClient(main.app) as running:

        def _call(method, key=key, **params):
            return running.post(
                "/mcp",
                json={"jsonrpc": "2.0", "id": 1, "method": method, "params": params},
                headers={
                    "Authorization": f"Bearer {key}",
                    "Accept": "application/json, text/event-stream",
                    "MCP-Protocol-Version": "2025-06-18",
                },
            )

        def tool(tool_name, **arguments):
            result = _call("tools/call", name=tool_name, arguments=arguments).json()["result"]
            text = result["content"][0]["text"] if result["content"] else "null"
            return text if result.get("isError") else json.loads(text)

        _call.tool = tool
        yield _call


def test_no_key_no_entry(call):
    assert call("tools/list", key="wrong").status_code == 401


def test_a_revoked_key_stops_working(call, client, pro):
    assert call("tools/list").status_code == 200
    key_id = client.get("/api/account/keys", headers=pro).json()[0]["id"]
    client.delete(f"/api/account/keys/{key_id}", headers=pro)
    assert call("tools/list").status_code == 401


def test_claude_can_make_a_deck_and_quiz_you(call):
    tools = {t["name"] for t in call("tools/list").json()["result"]["tools"]}
    assert tools == {
        "list_decks", "create_deck", "add_cards", "get_due_cards", "review_card", "get_stats",
    }  # fmt: skip
    deck = call.tool("create_deck", name="OSPF")
    cards = [{"front": "OSPF's metric?", "back": "Cost, from bandwidth"}]
    assert call.tool("add_cards", deck_id=deck["id"], cards=cards)["added"] == 1
    assert call.tool("add_cards", deck_id=deck["id"], cards=cards)["added"] == 0
    due = call.tool("get_due_cards")
    assert due["cards"][0]["front"] == "OSPF's metric?"
    assert call.tool("review_card", card_id=due["cards"][0]["id"], grade=3)["next_due"]
    assert call.tool("get_stats")["reviewed_today"] == 1


def test_claude_gets_a_readable_error(call):
    assert "Deck not found" in call.tool("get_due_cards", deck_id=999)
