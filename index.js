(function(u,a,R,i,n,y,p){"use strict";
const React=a.React,ReactNative=a.ReactNative,FluxDispatcher=a.FluxDispatcher;
const findByProps=R.findByProps,findByName=R.findByName;
const patcher=n.patcher,logger=n.logger,storage=i.storage,vendetta=n;
const Forms=y.Forms,useProxy=p.useProxy;
const MIN_MINUTES = 1, MAX_MINUTES = 1440;
if (storage.channelId === undefined) storage.channelId = "";
if (storage.message === undefined) storage.message = "hola";
if (storage.minutes === undefined) storage.minutes = "1";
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
  const minutes = Number(String(storage.minutes || "").trim().replace(",", "."));
  if (!/^\d{15,21}$/.test(channelId)) return { error: "ID de canal invalido (solo numeros)" };
  if (!message.trim()) return { error: "El mensaje esta vacio" };
  if (message.length > 2000) return { error: "El mensaje pasa de 2000 caracteres" };
  if (!(minutes >= MIN_MINUTES && minutes <= MAX_MINUTES))
    return { error: "El tiempo debe ser de " + MIN_MINUTES + " a " + MAX_MINUTES + " minutos" };
  return { channelId: channelId, message: message, minutes: minutes };
}

function send(cfg) {
  const mine = session;
  function fail(e) {
    logger.error("AutoMensaje: " + ((e && e.message) || e));
    if (mine === session) stop("Detenido: no se pudo enviar (revisa el ID, permisos o modo lento)");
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
  storage.status = "Activo";
  timer = setInterval(function () { send(cfg); }, cfg.minutes * 60000);
  send(cfg);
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
      h(FormInput, { title: "Cada cuantos minutos (minimo 1)", placeholder: "1", keyboardType: "numeric",
        value: storage.minutes, onChange: function (v) { edit("minutes", v); } }),
      h(FormSwitchRow, { label: "Activar", value: !!storage.running,
        onValueChange: function (v) { if (v) start(); else stop(); } }),
      h(FormText, { style: { marginLeft: 16, marginTop: 8, marginRight: 16 } }, storage.status)));
}

function onLoad() { stop(); }
function onUnload() { stop(); }
var g={onLoad:typeof onLoad==="function"?onLoad:undefined,onUnload:typeof onUnload==="function"?onUnload:undefined,settings:typeof Settings==="function"?Settings:undefined};
return u.default=g,Object.defineProperty(u,"__esModule",{value:!0}),u
})({},vendetta.metro.common,vendetta.metro,vendetta.plugin,vendetta,vendetta.ui.components,vendetta.storage);