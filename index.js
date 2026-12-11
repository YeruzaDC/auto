(function(u,a,R,i,n,y,p){"use strict";
const React=a.React,ReactNative=a.ReactNative,FluxDispatcher=a.FluxDispatcher;
const findByProps=R.findByProps,findByName=R.findByName;
const patcher=n.patcher,logger=n.logger,storage=i.storage,vendetta=n;
const Forms=y.Forms,useProxy=p.useProxy;

// Modos
// 0 = rafaga: 15 msgs cada 2s (se detiene sola)
// 1 = 1 msg cada 1 minuto
// 2 = 1 msg cada 5 minutos
const MODES = {
  "0": { interval: 2000,   limit: 15,       label: "Rafaga: 15 msgs c/2s" },
  "1": { interval: 60000,  limit: Infinity, label: "1 msg c/1min" },
  "2": { interval: 300000, limit: Infinity, label: "1 msg c/5min" }
};

if (storage.channelId === undefined) storage.channelId = "";
if (storage.message === undefined) storage.message = "hola";
if (storage.mode === undefined) storage.mode = "1";
storage.running = false;
storage.status = "Apagado";
let timer = null, session = 0;

function stop(reason) {
  session++;
  if (timer !== null) { clearInterval(timer); timer = null; }
  storage.running = false;
  storage.status = reason || "Apagado";
}

function readConfig() {
  const channelId = String(storage.channelId || "").trim();
  const message = String(storage.message || "");
  const modeId = String(storage.mode || "").trim();
  if (!/^\d{15,21}$/.test(channelId)) return { error: "ID de canal invalido (solo numeros)" };
  if (!message.trim()) return { error: "El mensaje esta vacio" };
  if (message.length > 2000) return { error: "El mensaje pasa de 2000 caracteres" };
  if (!MODES[modeId]) return { error: "Modo invalido (usa 0, 1 o 2)" };
  return { channelId: channelId, message: message, modeId: modeId, mode: MODES[modeId] };
}

function send(cfg) {
  const mine = session;
  function fail(e) {
    logger.error("AutoMensaje: " + ((e && e.message) || e));
    if (mine === session) stop("Detenido: fallo al enviar (ID, permisos o rate limit)");
  }
  try {
    const Messages = findByProps("sendMessage", "editMessage");
    if (!Messages) throw new Error("no se encontro sendMessage");
    const result = Messages.sendMessage(cfg.channelId, {
      content: cfg.message, tts: false, invalidEmojis: [], validNonShortcutEmojis: []
    }, undefined, {});
    const ok = function () {
      if (mine === session) storage.status = "Ultimo envio: " + new Date().toLocaleTimeString();
    };
    if (result && typeof result.then === "function") result.then(ok, fail); else ok();
  } catch (e) { fail(e); }
}

function start() {
  stop();
  const cfg = readConfig();
  if (cfg.error) { storage.status = cfg.error; return; }
  storage.running = true;
  storage.status = "Activo (" + cfg.mode.label + ")";
  const mySession = session;
  let sent = 0;

  function doSend() {
    if (mySession !== session) return;
    send(cfg);
    sent++;
    if (sent >= cfg.mode.limit) {
      stop("Completado: " + sent + " msgs (modo " + cfg.modeId + ")");
    }
  }

  // Primer envio inmediato
  doSend();
  // Si el modo tiene mas de 1 envio, programa el intervalo
  if (cfg.mode.limit === Infinity || cfg.mode.limit > 1) {
    timer = setInterval(doSend, cfg.mode.interval);
  }
}

function edit(key, value) {
  storage[key] = value;
  if (storage.running) stop("Apagado porque cambiaste los datos. Vuelve a activar.");
}

function Settings() {
  useProxy(storage);
  const h = React.createElement;
  const { FormInput, FormSwitchRow, FormSection, FormText } = Forms;
  return h(ReactNative.ScrollView, { style: { paddingBottom: 24 } },
    h(FormSection, { title: "Auto Mensaje" },
      h(FormInput, { title: "ID del canal", placeholder: "123456789012345678", keyboardType: "numeric",
        value: storage.channelId, onChange: function (v) { edit("channelId", v); } }),
      h(FormInput, { title: "Mensaje", placeholder: "hola",
        value: storage.message, onChange: function (v) { edit("message", v); } }),
      h(FormInput, {
        title: "Modo (0=rafaga 15/2s, 1=cada 1min, 2=cada 5min)",
        placeholder: "1", keyboardType: "numeric",
        value: storage.mode, onChange: function (v) { edit("mode", v); }
      }),
      h(FormSwitchRow, { label: "Activar", value: !!storage.running,
        onValueChange: function (v) { if (v) start(); else stop(); } }),
      h(FormText, { style: { marginLeft: 16, marginTop: 8, marginRight: 16 } }, storage.status)));
}

function onLoad() { stop(); }
function onUnload() { stop(); }
var g={onLoad:typeof onLoad==="function"?onLoad:undefined,onUnload:typeof onUnload==="function"?onUnload:undefined,settings:typeof Settings==="function"?Settings:undefined};
return u.default=g,Object.defineProperty(u,"__esModule",{value:!0}),u
})({},vendetta.metro.common,vendetta.metro,vendetta.plugin,vendetta,vendetta.ui.components,vendetta.storage);
