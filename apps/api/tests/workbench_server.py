"""Run the real API and a local model double for the browser integration suite."""

from __future__ import annotations

import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from typing import Any

import uvicorn

selections: list[dict[str, Any]] = []


class ModelDouble(BaseHTTPRequestHandler):
    def send_json(self, payload):
        body = json.dumps(payload).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path != "/selections":
            return self.send_error(404)
        self.send_json(selections)

    def do_POST(self):
        if self.path != "/v1/chat/completions" or self.headers.get("Authorization") != "Bearer browser-test":
            return self.send_error(404)
        request = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        asked = json.loads(request["messages"][1]["content"])
        if "learner_message" in asked:  # the coach reading free text
            worded = "Tens and ones are counted apart, then put together."
            reply = worded if "bridge" in asked["learner_message"] else ""
            content = json.dumps({"intent": "explain", "reply": reply})
            return self.send_json({"choices": [{"message": {"content": content}}]})
        options = asked["variants"]
        selections.append(options[1]["figure"])
        self.send_json({"choices": [{"message": {"content": '{"index":1}'}}]})


if __name__ == "__main__":
    with (
        TemporaryDirectory(prefix="learningto-workbench-") as directory,
        ThreadingHTTPServer(("127.0.0.1", 3302), ModelDouble) as model,
    ):
        os.environ.update({
            "LEARNINGTO_DATABASE_URL": f"sqlite:///{Path(directory) / 'workbench.sqlite'}",
            "LEARNINGTO_ALLOW_TIME_TRAVEL": "true",
            "LEARNINGTO_AUTO_CREATE_SCHEMA": "true",
            "LEARNINGTO_PRACTICE_MODEL": "browser-test",
            "LEARNINGTO_PRACTICE_MODEL_API_KEY": "browser-test",
            "LEARNINGTO_PRACTICE_MODEL_BASE_URL": "http://127.0.0.1:3302/v1",
        })
        Thread(target=model.serve_forever, daemon=True).start()
        # Imported after the environment is set, so the app reads this test database.
        from learningto_api import db
        from learningto_api.main import app
        from learningto_api.models import ServedItem

        def answer_key(item_id: str) -> dict[str, str]:
            """Test server only: the right choice, so browser tests can seed a learner's history quickly."""
            session = next(db.get_session())
            try:
                return {"choice_id": session.get(ServedItem, item_id).snapshot["answer_id"]}
            finally:
                session.close()

        app.add_api_route("/test/answer/{item_id}", answer_key, methods=["GET"])
        try:
            uvicorn.run(app, host="127.0.0.1", port=3301)
        finally:
            model.shutdown()
