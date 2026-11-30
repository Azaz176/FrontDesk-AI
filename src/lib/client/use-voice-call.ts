"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createBargeInGate } from "./barge-in-gate";

export type CallStatus = "idle" | "connecting" | "live" | "ending" | "ended" | "error";

export interface CallItem {
  id: string;
  kind: "caller" | "agent" | "tool";
  text: string;
  tool?: { name: string; status: "running" | "done"; ok?: boolean; output?: Record<string, unknown> };
}

export interface CallSummary {
  id: string;
  summary?: string;
  outcome?: string;
  sentiment?: string;
  followUp?: string;
  valueUsd: number;
  durationSec: number;
}

const SILENCE = new Int16Array(512).buffer;

let seq = 0;
const nextId = () => `i${++seq}`;

export function useVoiceCall({ businessId, sandboxId, onActivity }: { businessId: string; sandboxId: string | null; onActivity?: () => void }) {
  const [status, setStatus] = useState<CallStatus>("idle");
  const [items, setItems] = useState<CallItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<CallSummary | null>(null);
  const [muted, setMuted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [maxSeconds, setMaxSeconds] = useState(300);
  const [agentSpeaking, setAgentSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [stage, setStage] = useState<string | null>(null);

  const ws = useRef<WebSocket | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const micCtx = useRef<AudioContext | null>(null);
  const playCtx = useRef<AudioContext | null>(null);
  const player = useRef<AudioWorkletNode | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const mutedRef = useRef(false);
  const speakingRef = useRef(false);
  const statusRef = useRef<CallStatus>("idle");
  const activity = useRef(onActivity);

  useEffect(() => {
    activity.current = onActivity;
  }, [onActivity]);

  const setPhase = useCallback((s: CallStatus) => {
    statusRef.current = s;
    setStatus(s);
  }, []);

  const teardown = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    void micCtx.current?.close().catch(() => {});
    void playCtx.current?.close().catch(() => {});
    micCtx.current = null;
    playCtx.current = null;
    player.current = null;
    if (ws.current && ws.current.readyState <= WebSocket.OPEN) ws.current.close();
    ws.current = null;
    speakingRef.current = false;
    setAgentSpeaking(false);
    setMicLevel(0);
  }, []);

  useEffect(() => teardown, [teardown]);

  const onMessage = useCallback(
    (event: MessageEvent) => {
      if (event.data instanceof ArrayBuffer) {
        player.current?.port.postMessage(event.data, [event.data]);
        return;
      }
      const m = JSON.parse(String(event.data));
      switch (m.type) {
        case "ready": {
          setPhase("live");
          setMaxSeconds(m.maxSeconds ?? 300);
          const started = Date.now();
          timer.current = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 500);
          break;
        }
        case "transcript":
          setItems((prev) => {
            const last = prev.at(-1);
            if (m.role === "agent" && last?.kind === "agent") {
              return [...prev.slice(0, -1), { ...last, text: `${last.text} ${m.text}`.replace(/\s+/g, " ").trim() }];
            }
            return [...prev, { id: nextId(), kind: m.role === "caller" ? "caller" : "agent", text: m.text }];
          });
          break;
        case "tool":
          setItems((prev) => {
            if (m.status === "running") return [...prev, { id: nextId(), kind: "tool", text: m.label, tool: { name: m.name, status: "running" } }];
            const idx = prev.findLastIndex((it) => it.tool?.name === m.name && it.tool?.status === "running");
            const done: CallItem = { id: idx >= 0 ? prev[idx].id : nextId(), kind: "tool", text: m.label, tool: { name: m.name, status: "done", ok: m.output?.ok, output: m.output } };
            return idx >= 0 ? [...prev.slice(0, idx), done, ...prev.slice(idx + 1)] : [...prev, done];
          });
          if (m.status === "done") activity.current?.();
          break;
        case "interrupted":
          player.current?.port.postMessage("clear");
          break;
        case "ending":
          setPhase("ending");
          if (timer.current) clearInterval(timer.current);
          break;
        case "ended":
          setSummary(m.conversation);
          setPhase("ended");
          activity.current?.();
          break;
        case "error":
          setError(m.message);
          break;
      }
    },
    [setPhase],
  );

  const start = useCallback(async () => {
    if (!sandboxId || statusRef.current === "connecting" || statusRef.current === "live") return;
    setItems([]);
    setSummary(null);
    setError(null);
    setElapsed(0);
    setPhase("connecting");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("NO_MEDIA");
      setStage("Allow microphone access in your browser to start the call");
      const media = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
      setStage("Connecting the call…");
      stream.current = media;

      const out = new AudioContext({ sampleRate: 24000 });
      playCtx.current = out;
      await out.audioWorklet.addModule("/worklets/player-processor.js");
      const playNode = new AudioWorkletNode(out, "player-processor", { outputChannelCount: [1] });
      playNode.connect(out.destination);
      playNode.port.onmessage = (e) => {
        if (speakingRef.current !== e.data.playing) {
          speakingRef.current = e.data.playing;
          setAgentSpeaking(e.data.playing);
        }
      };
      player.current = playNode;

      const input = new AudioContext();
      micCtx.current = input;
      await input.audioWorklet.addModule("/worklets/mic-processor.js");
      const source = input.createMediaStreamSource(media);
      const micNode = new AudioWorkletNode(input, "mic-processor");
      const sink = input.createGain();
      sink.gain.value = 0;
      source.connect(micNode).connect(sink).connect(input.destination);

      const socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/voice`);
      socket.binaryType = "arraybuffer";
      ws.current = socket;
      let level = 0;
      const gate = createBargeInGate(SILENCE);
      micNode.port.onmessage = (e: MessageEvent<{ pcm: ArrayBuffer; rms: number }>) => {
        level = level * 0.6 + e.data.rms * 0.4;
        setMicLevel(level);
        if (socket.readyState !== WebSocket.OPEN || statusRef.current !== "live") return;
        if (mutedRef.current) {
          socket.send(SILENCE);
          return;
        }
        for (const frame of gate(e.data.pcm, e.data.rms, speakingRef.current)) socket.send(frame);
      };
      socket.onopen = () => socket.send(JSON.stringify({ type: "start", businessId, sandboxId }));
      socket.onmessage = onMessage;
      socket.onerror = () => setError("Couldn't connect to the voice server.");
      socket.onclose = () => {
        teardown();
        if (statusRef.current === "connecting" || statusRef.current === "live" || statusRef.current === "ending") {
          setPhase(statusRef.current === "connecting" ? "error" : "ended");
        }
      };
    } catch (err) {
      teardown();
      const name = err instanceof Error ? err.name : "";
      setError(
        name === "NotAllowedError" || name === "SecurityError"
          ? "Microphone access was blocked. Allow the microphone in your browser's address bar, or use Chat."
          : name === "NotFoundError"
            ? "No microphone was found. Plug one in, or use Chat."
            : "Your browser can't start a voice call here. Try Chrome or Edge, or use Chat.",
      );
      setPhase("error");
    }
  }, [businessId, sandboxId, onMessage, teardown, setPhase]);

  const hangUp = useCallback(() => {
    const socket = ws.current;
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: "stop" }));
      setPhase("ending");
      player.current?.port.postMessage("clear");
      // Safety net if the server never confirms.
      setTimeout(() => statusRef.current === "ending" && teardown(), 10_000);
    } else {
      teardown();
      setPhase("idle");
    }
  }, [teardown, setPhase]);

  const sendText = useCallback((text: string) => {
    const socket = ws.current;
    if (!text.trim() || socket?.readyState !== WebSocket.OPEN || statusRef.current !== "live") return false;
    player.current?.port.postMessage("clear");
    socket.send(JSON.stringify({ type: "text", text }));
    setItems((prev) => [...prev, { id: nextId(), kind: "caller", text }]);
    return true;
  }, []);

  const toggleMute = useCallback(() => {
    mutedRef.current = !mutedRef.current;
    setMuted(mutedRef.current);
  }, []);

  const reset = useCallback(() => {
    teardown();
    setItems([]);
    setSummary(null);
    setError(null);
    setPhase("idle");
  }, [teardown, setPhase]);

  return { status, stage, items, error, summary, muted, elapsed, maxSeconds, agentSpeaking, micLevel, start, hangUp, sendText, toggleMute, reset };
}
