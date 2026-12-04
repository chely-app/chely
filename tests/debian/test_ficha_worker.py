"""Hecho por Claude · 2026-12-04 · Prueba ficha_worker.py con Ollama y Supabase simulados (sin red ni IA).
Uso: python3 tests/debian/test_ficha_worker.py
"""
import json, os, subprocess, sys, tempfile, threading
from http.server import BaseHTTPRequestHandler, HTTPServer

calls = {"ollama": [], "fn": []}
JOB = {"patient_id": "00000000-0000-4000-8000-000000000001", "base": None,
       "estudios": [{"id": f"00000000-0000-4000-8000-00000000010{i}", "title": f"Análisis {i}", "study_date": f"2026-0{i}-01",
                     "report_text": f"Glucemia 9{i} mg/dL " + "x" * 9000, "hash": f"h{i}"} for i in range(1, 4)]}
served = {"n": 0}

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        self._send(200, {"models": [{"name": "qwen-test"}]})
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if self.path == "/api/chat":
            calls["ollama"].append(body)
            self._send(200, {"message": {"content": "<think>x</think>VALORES:\nGlucemia (mg/dL): 2026-01-01 91\nHALLAZGOS:\nESTUDIOS:\n2026-01-01 Análisis 1"}})
        else:
            assert self.headers["x-chely-servidor"] == "tok-123"
            calls["fn"].append(body)
            if body["action"] == "ping": return self._send(200, {"ok": True})
            if body["action"] == "pendiente":
                served["n"] += 1
                return self._send(200, {"trabajo": JOB if served["n"] == 1 else None})
            if body["action"] == "guardar": return self._send(200, {"guardada": True, "estudios": len(body["study_hashes"])})
    def _send(self, code, obj):
        data = json.dumps(obj).encode(); self.send_response(code)
        self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data)

srv = HTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_port}"
d = tempfile.mkdtemp(); conf = os.path.join(d, "ficha.env")
open(conf, "w").write(f"FUNCTION_URL={url}/fn\nSERVER_TOKEN=tok-123\nOLLAMA_URL={url}\nMODEL=qwen-test\n")
env = {**os.environ, "CHELY_FICHA_CONF": conf, "CHELY_FICHA_LOCK": os.path.join(d, "lock")}
worker = os.path.join(os.path.dirname(__file__), "..", "..", "debian", "ficha", "ficha_worker.py")

out = subprocess.run([sys.executable, worker, "--probar"], env=env, capture_output=True, text=True)
assert out.returncode == 0 and "OK  Supabase" in out.stdout, out.stdout; print("  OK: --probar comprueba Ollama y el token")

out = subprocess.run([sys.executable, worker], env=env, capture_output=True, text=True)
assert out.returncode == 0, out.stderr
assert len(calls["ollama"]) == 3, len(calls["ollama"]); print("  OK: arma la ficha en tandas (3 informes largos → 3 tandas)")
assert "<ficha_anterior>\nVALORES:" in calls["ollama"][1]["messages"][1]["content"]; print("  OK: cada tanda parte de la ficha anterior")
g = [c for c in calls["fn"] if c["action"] == "guardar"][0]
assert set(g["study_hashes"].values()) == {"h1", "h2", "h3"} and "<think>" not in g["card"]; print("  OK: guarda con las huellas de todos los estudios y sin razonamiento interno")
assert "Glucemia 9" not in out.stdout and "Análisis" not in out.stdout; print("  OK: el registro no muestra texto médico")
print("TODAS LAS PRUEBAS DEL SERVIDOR PASARON")
