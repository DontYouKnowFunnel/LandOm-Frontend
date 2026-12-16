import { useCallback, useEffect, useRef } from "react";
import RrwebPlayer from "rrweb-player";
import "rrweb-player/dist/style.css";

const CONTROLLER_HEIGHT = 64;
const MIN_PLAYER_HEIGHT = 240;
const RESIZE_THRESHOLD_PX = 2;

const calculatePlayerDimensions = (width: number, height: number) => {
  const nextWidth = Math.floor(width);
  const nextHeight = Math.floor(height);
  const availableHeight =
    nextHeight > CONTROLLER_HEIGHT ? nextHeight - CONTROLLER_HEIGHT : 0;
  const playerHeight = Math.max(
    MIN_PLAYER_HEIGHT,
    availableHeight || Math.round(nextWidth * 0.56)
  );

  return { width: nextWidth, height: nextHeight, playerHeight };
};

interface SessionReplayPlayerProps {
  events: unknown[];
}

const SessionReplayPlayer = ({ events }: SessionReplayPlayerProps) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<RrwebPlayer | null>(null);
  const sizeRef = useRef({ width: 0, height: 0 });
  const rafIdRef = useRef<number | null>(null);
  const eventsRef = useRef(events);

  const destroyPlayer = useCallback(() => {
    playerRef.current?.$destroy();
    playerRef.current = null;
    if (containerRef.current) {
      containerRef.current.innerHTML = "";
    }
  }, []);

  const mountPlayer = useCallback(
    (targetEvents: unknown[], width: number, height: number) => {
      if (!containerRef.current || targetEvents.length === 0) return;

      const dims = calculatePlayerDimensions(width, height);
      if (dims.width <= 0) return;

      destroyPlayer();
      sizeRef.current = { width: dims.width, height: dims.height };

      playerRef.current = new RrwebPlayer({
        target: containerRef.current,
        props: {
          events: targetEvents,
          width: dims.width,
          height: dims.playerHeight,
          autoPlay: false,
          skipInactive: true,
          speedOption: [1, 2, 4],
          speed: 1,
          inactiveColor: "#f1f5f9",
          showWarning: false,

          mouseTail: {
            duration: 280,
            lineCap: "round",
            lineWidth: 4,
            strokeStyle: "#3b82f6",
          },
        },
      });
    },
    [destroyPlayer]
  );

  useEffect(() => {
    eventsRef.current = events;

    if (!wrapperRef.current || !containerRef.current || events.length === 0) {
      destroyPlayer();
      return;
    }

    const rect = wrapperRef.current.getBoundingClientRect();
    if (rect.width > 0) {
      mountPlayer(events, rect.width, rect.height);
    }

    return destroyPlayer;
  }, [destroyPlayer, events, mountPlayer]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const applyResize = (rawWidth: number, rawHeight: number) => {
      const dims = calculatePlayerDimensions(rawWidth, rawHeight);
      if (dims.width <= 0) return;

      if (!playerRef.current) {
        mountPlayer(eventsRef.current, dims.width, dims.height);
        return;
      }

      if (
        Math.abs(dims.width - sizeRef.current.width) <= RESIZE_THRESHOLD_PX &&
        Math.abs(dims.height - sizeRef.current.height) <= RESIZE_THRESHOLD_PX
      ) {
        return;
      }

      sizeRef.current = { width: dims.width, height: dims.height };
      playerRef.current.$set({
        width: dims.width,
        height: dims.playerHeight,
      });
      playerRef.current.triggerResize();
    };

    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;

      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }

      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        applyResize(rect.width, rect.height);
      });
    });

    observer.observe(wrapper);

    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      observer.disconnect();
    };
  }, [mountPlayer]);

  if (events.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-lg bg-slate-50 text-sm text-slate-400">
        리플레이 데이터가 없습니다.
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className="landom-replay-player min-h-0 w-full flex-1"
    >
      <div
        ref={containerRef}
        className="h-full overflow-hidden rounded-lg border border-slate-100 bg-slate-50"
      />
    </div>
  );
};

export default SessionReplayPlayer;
