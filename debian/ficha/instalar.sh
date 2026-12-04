#!/usr/bin/env bash
# Hecho por Claude · 2026-12-04 · Instala en el servidor Debian el armado de fichas de Chely con Qwen.
# Uso (en el servidor):  curl -fsSL https://raw.githubusercontent.com/chely-app/chely/main/debian/ficha/instalar.sh | sudo bash
# Se puede correr de nuevo para actualizar: conserva el token existente.
set -euo pipefail
RAW="https://raw.githubusercontent.com/chely-app/chely/main/debian/ficha"
APP_DIR=/opt/chely-ficha
CONF_DIR=/etc/chely-ficha
CONF="$CONF_DIR/ficha.env"
RUN_USER=chelyapp
MODEL="qwen3:30b-a3b-instruct-2507-q4_K_M"
FUNCTION_URL="https://ypxmqaseqslswotcffdu.supabase.co/functions/v1/ficha-servidor"

[ "$(id -u)" = 0 ] || { echo "Correlo con sudo."; exit 1; }
id "$RUN_USER" >/dev/null 2>&1 || { echo "No existe el usuario $RUN_USER."; exit 1; }

echo "1/4 Descargando el programa…"
install -d -m 755 "$APP_DIR"
curl -fsSL "$RAW/ficha_worker.py" -o "$APP_DIR/ficha_worker.py.nuevo"
python3 -m py_compile "$APP_DIR/ficha_worker.py.nuevo"
mv "$APP_DIR/ficha_worker.py.nuevo" "$APP_DIR/ficha_worker.py"
chown root:root "$APP_DIR/ficha_worker.py"; chmod 755 "$APP_DIR/ficha_worker.py"

echo "2/4 Configuración y token del servidor…"
install -d -m 750 -o root -g "$RUN_USER" "$CONF_DIR"
if [ ! -f "$CONF" ]; then
  TOKEN="$(python3 -c 'import secrets; print(secrets.token_urlsafe(48))')"
  umask 027
  cat > "$CONF" <<EOF
# Hecho por Claude · 2026-12-04 · Configuración del armado de fichas. NO compartir SERVER_TOKEN.
FUNCTION_URL=$FUNCTION_URL
SERVER_TOKEN=$TOKEN
OLLAMA_URL=http://127.0.0.1:11434
MODEL=$MODEL
EOF
  chown root:"$RUN_USER" "$CONF"; chmod 640 "$CONF"
  echo "   Token nuevo creado."
else
  echo "   Ya existía una configuración: se conserva el token."
fi

echo "3/4 Servicio y temporizador (cada 10 minutos)…"
cat > /etc/systemd/system/chely-ficha.service <<EOF
# Hecho por Claude · 2026-12-04
[Unit]
Description=Chely: armar fichas de contexto con Qwen
After=network-online.target ollama.service
Wants=network-online.target

[Service]
Type=oneshot
User=$RUN_USER
ExecStart=/usr/bin/python3 $APP_DIR/ficha_worker.py
StateDirectory=chely-ficha
Nice=10
TimeoutStartSec=3h
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
EOF
cat > /etc/systemd/system/chely-ficha.timer <<EOF
# Hecho por Claude · 2026-12-04
[Unit]
Description=Chely: revisar fichas pendientes cada 10 minutos

[Timer]
OnBootSec=5min
OnUnitActiveSec=10min

[Install]
WantedBy=timers.target
EOF
systemctl daemon-reload
systemctl enable --now chely-ficha.timer >/dev/null

echo "4/4 Listo."
echo
echo "================================================================"
echo "Copiá esta HUELLA y pasásela a Claude (no es el token, es seguro):"
python3 - "$CONF" <<'PY'
import hashlib, sys
for line in open(sys.argv[1], encoding="utf-8"):
    if line.startswith("SERVER_TOKEN="):
        print(hashlib.sha256(line.split("=", 1)[1].strip().encode()).hexdigest())
PY
echo "================================================================"
echo "Después de que Claude la cargue, comprobá con:"
echo "  sudo -u $RUN_USER python3 $APP_DIR/ficha_worker.py --probar"
