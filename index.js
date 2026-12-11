(function(u,a,R,i,n,y,p){"use strict";
const React=a.React,ReactNative=a.ReactNative,FluxDispatcher=a.FluxDispatcher;
const findByProps=R.findByProps,findByName=R.findByName;
const patcher=n.patcher,logger=n.logger,storage=i.storage,vendetta=n;
const Forms=y.Forms,useProxy=p.useProxy;
const MIN_MINUTES = 0, MAX_MINUTES = 1440, MIN_MS = 2;
if (storage.channelId === undefined) storage.channelId = "";
if (storage.message === undefined) storage.message = "hola";
if (storage.minutes === undefined) storage.minutes = "1";
if (storage.voiceId === undefined) storage.voiceId = "";
storage.voiceStatus = "";
if (storage.running === undefined) storage.running = false;
if (storage.status === undefined) storage.status = "Apagado";
if (storage.voiceAuto === undefined) storage.voiceAuto = false;
const STARTUP_DELAY = 10000;
let timer = null, resumeTimer = null, voiceTimer = null, session = 0;

function stop(reason) {
  session++;
  if (timer !== null) { clearInterval(timer); timer = null; }
  if (resumeTimer !== null) { clearTimeout(resumeTimer); resumeTimer = null; }
  storage.running = false;
  storage.status = reason || "Apagado";
}

function readConfig() {
  const channelId = String(storage.channelId || "").replace(/[<#>]/g, "").replace(/[^\d]/g, "").trim();
  const message = String(storage.message || "");
  const minutes = Number(String(storage.minutes || "").trim().replace(",", "."));
  if (!/^\d{15,21}\$/.test(channelId)) return { error: "ID de canal invalido (solo numeros)" };
  if (!message.trim()) return { error: "El mensaje esta vacio" };
  if (message.length > 2000) return { error: "El mensaje pasa de 2000 caracteres" };
  if (!(minutes >= MIN_MINUTES && minutes <= MAX_MINUTES))
    return { error: "El tiempo debe ser 0 (2 ms) o de " + MIN_MINUTES + " a " + MAX_MINUTES + " minutos" };
  return { channelId: channelId, message: message, minutes: minutes };
}

function send(cfg) {
  const mine = session;
  storage.lastSent = Date.now();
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
  const ms = Math.max(cfg.minutes * 60000, MIN_MS);
  timer = setInterval(function () { send(cfg); }, ms);
  send(cfg);
}

function resume() {
  const cfg = readConfig();
  if (cfg.error) { stop(cfg.error); return; }
  const every = Math.max(cfg.minutes * 60000, MIN_MS);
  const elapsed = Date.now() - (storage.lastSent || 0);
  const wait = Math.min(every, Math.max(STARTUP_DELAY, every - elapsed));
  storage.status = "Activo (retomado al abrir Discord)";
  resumeTimer = setTimeout(function () {
    resumeTimer = null;
    timer = setInterval(function () { send(cfg); }, every);
    send(cfg);
  }, wait);
}

function edit(key, value) {
  storage[key] = value;
  if (storage.running) stop("Apagado porque cambiaste los datos. Vuelve a activar.");
}

function joinVoice() {
  const id = String(storage.voiceId || "").trim();
  if (!/^\d{15,21}\$/.test(id)) { storage.voiceStatus = "ID de canal de voz invalido (solo numeros)"; return; }
  try {
    const Channels = findByProps("getChannel", "getDMFromUserId");
    if (Channels) {
      const channel = Channels.getChannel(id);
      if (!channel) { storage.voiceStatus = "No encuentro ese canal en tu cuenta"; return; }
      if (channel.type !== 2 && channel.type !== 13) { storage.voiceStatus = "Ese ID no es de un canal de voz"; return; }
    }
    const Voice = findByProps("selectVoiceChannel");
    if (!Voice) throw new Error("no se encontro selectVoiceChannel");
    Voice.selectVoiceChannel(id);
    storage.voiceStatus = "Entrando al canal de voz...";
  } catch (e) {
    logger.error("AutoMensaje voz: " + ((e && e.message) || e));
    storage.voiceStatus = "Error al entrar: " + ((e && e.message) || e);
  }
}

function leaveVoice() {
  try {
    const Voice = findByProps("selectVoiceChannel");
    if (!Voice) throw new Error("no se encontro selectVoiceChannel");
    Voice.selectVoiceChannel(null);
    storage.voiceStatus = "Saliste de la voz";
  } catch (e) {
    logger.error("AutoMensaje voz: " + ((e && e.message) || e));
    storage.voiceStatus = "Error al salir: " + ((e && e.message) || e);
  }
}

function Settings() {
  useProxy(storage);
  const h = React.createElement;
  const { FormInput, FormRow, FormSwitchRow, FormSection, FormText } = Forms;
  return h(ReactNative.ScrollView, { style: { paddingBottom: 24 } },
    h(FormSection, { title: "Auto Mensaje" },
      h(FormInput, { title: "ID del canal", placeholder: "123456789012345678", keyboardType: "numeric",
        value: storage.channelId, onChange: function (v) { edit("channelId", v); } }),
      h(FormInput, { title: "Mensaje", placeholder: "hola",
        value: storage.message, onChange: function (v) { edit("message", v); } }),
      h(FormInput, { title: "Tiempo: 0 = cada 2 ms | 1 = cada minuto", placeholder: "1", keyboardType: "numeric",
        value: storage.minutes, onChange: function (v) { edit("minutes", v); } }),
      h(FormSwitchRow, { label: "Activar", value: !!storage.running,
        onValueChange: function (v) { if (v) start(); else stop(); } }),
      h(FormText, { style: { marginLeft: 16, marginTop: 8, marginRight: 16 } }, storage.status)),
    h(FormSection, { title: "Canal de voz" },
      h(FormInput, { title: "ID del canal de voz", placeholder: "123456789012345678", keyboardType: "numeric",
        value: storage.voiceId, onChange: function (v) { storage.voiceId = v; } }),
      h(FormRow, { label: "Entrar al canal de voz", onPress: joinVoice }),
      h(FormRow, { label: "Salir de la voz", onPress: leaveVoice }),
      h(FormSwitchRow, { label: "Entrar solo al abrir Discord", value: !!storage.voiceAuto,
        onValueChange: function (v) { storage.voiceAuto = v; } }),
      h(FormText, { style: { marginLeft: 16, marginTop: 8, marginRight: 16 } }, storage.voiceStatus)));
}

function clearVoiceTimer() {
  if (voiceTimer !== null) { clearTimeout(voiceTimer); voiceTimer = null; }
}

function onLoad() {
  if (storage.running) resume();
  storage.voiceStatus = "";
  if (storage.voiceAuto) voiceTimer = setTimeout(function () { voiceTimer = null; joinVoice(); }, STARTUP_DELAY);
}

// Solo se llama al desactivar el plugin, no al cerrar Discord.
function onUnload() { clearVoiceTimer(); stop(); }
var g={onLoad:typeof onLoad==="function"?onLoad:undefined,onUnload:typeof onUnload==="function"?onUnload:undefined,settings:typeof Settings==="function"?Settings:undefined};
return u.default=g,Object.defineProperty(u,"__esModule",{value:!0}),u
})({},vendetta.metro.common,vendetta.metro,vendetta.plugin,vendetta,vendetta.ui.components,vendetta.storage);
