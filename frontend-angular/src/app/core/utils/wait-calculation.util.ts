export const DEFAULT_TURNOVER_MINUTES = 5;

export const PRIORITY_RANK: Record<string, number> = {
  P1: 0,
  P2: 1,
  P3: 2,
  P4: 3,
};

export const STATUS_RANK: Record<string, number> = {
  active: 0,
  called: 1,
  waiting: 2,
  completed: 3,
  'no-show': 4,
};

export function calculateRoomWaitTimes(
  roomTokens: any[],
  nowMs = Date.now(),
  turnoverMinutes = DEFAULT_TURNOVER_MINUTES
): Map<number | string, { wait: string; waitMinutes: number; isOverrun: boolean }> {
  const waitMap = new Map();
  if (!roomTokens || roomTokens.length === 0) return waitMap;

  const activeTokens = roomTokens.filter((t) => t.status === 'active');
  const calledTokens = roomTokens.filter((t) => t.status === 'called');
  const waitingTokens = roomTokens.filter((t) => t.status === 'waiting');

  waitingTokens.sort((a, b) => {
    const pa = PRIORITY_RANK[a.priority] ?? 99;
    const pb = PRIORITY_RANK[b.priority] ?? 99;
    if (pa !== pb) return pa - pb;

    const timeA = a.queue_entered_at
      ? new Date(a.queue_entered_at).getTime()
      : (a.created_at ? new Date(a.created_at).getTime() : 0);
    const timeB = b.queue_entered_at
      ? new Date(b.queue_entered_at).getTime()
      : (b.created_at ? new Date(b.created_at).getTime() : 0);

    return timeA - timeB;
  });

  calledTokens.sort((a, b) => {
    const timeA = a.queue_entered_at
      ? new Date(a.queue_entered_at).getTime()
      : (a.created_at ? new Date(a.created_at).getTime() : 0);
    const timeB = b.queue_entered_at
      ? new Date(b.queue_entered_at).getTime()
      : (b.created_at ? new Date(b.created_at).getTime() : 0);
    return timeA - timeB;
  });

  let remainingActiveMinutes = 0;
  const activeToken = activeTokens[0] || null;

  if (activeToken) {
    const startTime = activeToken.time_started
      ? new Date(activeToken.time_started).getTime()
      : NaN;

    const elapsedMinutes =
      !isNaN(startTime) && startTime > 0
        ? Math.max(0, (nowMs - startTime) / 60000)
        : 0;

    const estDuration = Number(activeToken.estimated_duration) || 15;
    const isOverrun = elapsedMinutes >= estDuration;

    remainingActiveMinutes = isOverrun ? 0 : Math.max(0, estDuration - elapsedMinutes);

    waitMap.set(activeToken.id, {
      wait: 'Active now',
      waitMinutes: -1,
      isOverrun,
    });
  }

  let currentTimelineMinutes = activeToken ? remainingActiveMinutes : 0;

  calledTokens.forEach((calledToken) => {
    const procDuration = Number(calledToken.estimated_duration) || 15;

    if (activeToken) {
      const waitMinutes = Math.max(0, Math.round(currentTimelineMinutes + turnoverMinutes));
      waitMap.set(calledToken.id, {
        wait: waitMinutes === 0 ? 'Next' : `~${waitMinutes} min`,
        waitMinutes,
        isOverrun: false,
      });
      currentTimelineMinutes += turnoverMinutes + procDuration;
    } else {
      waitMap.set(calledToken.id, {
        wait: 'Next',
        waitMinutes: 0,
        isOverrun: false,
      });
      currentTimelineMinutes = procDuration;
    }
  });

  waitingTokens.forEach((waitingToken, index) => {
    const procDuration = Number(waitingToken.estimated_duration) || 15;

    if (!activeToken && calledTokens.length === 0 && index === 0) {
      waitMap.set(waitingToken.id, {
        wait: 'Next',
        waitMinutes: 0,
        isOverrun: false,
      });
      currentTimelineMinutes = procDuration;
    } else {
      const waitMinutes = Math.max(0, Math.round(currentTimelineMinutes + turnoverMinutes));
      waitMap.set(waitingToken.id, {
        wait: `~${waitMinutes} min`,
        waitMinutes,
        isOverrun: false,
      });
      currentTimelineMinutes += turnoverMinutes + procDuration;
    }
  });

  return waitMap;
}

export function calculateQueueWaitTimes(
  tokens: any[],
  nowMs = Date.now(),
  turnoverMinutes = DEFAULT_TURNOVER_MINUTES
): Map<number | string, { wait: string; waitMinutes: number; isOverrun: boolean }> {
  const masterMap = new Map();
  if (!tokens || tokens.length === 0) return masterMap;

  const roomGroups: Record<string, any[]> = {};
  tokens.forEach((t) => {
    const roomId = t.room_id || t.roomId || 'unassigned';
    if (!roomGroups[roomId]) {
      roomGroups[roomId] = [];
    }
    roomGroups[roomId].push(t);
  });

  Object.values(roomGroups).forEach((roomTokens) => {
    const roomWaitMap = calculateRoomWaitTimes(roomTokens, nowMs, turnoverMinutes);
    roomWaitMap.forEach((val, key) => {
      masterMap.set(key, val);
    });
  });

  return masterMap;
}

export function sortOperationalQueueRows(rows: any[]): any[] {
  return [...rows].sort((a, b) => {
    const statusRankA = STATUS_RANK[a.status] ?? 99;
    const statusRankB = STATUS_RANK[b.status] ?? 99;
    if (statusRankA !== statusRankB) {
      return statusRankA - statusRankB;
    }

    if (a.status === 'waiting' && b.status === 'waiting') {
      const pa = PRIORITY_RANK[a.priority] ?? 99;
      const pb = PRIORITY_RANK[b.priority] ?? 99;
      if (pa !== pb) return pa - pb;
    }

    const timeA = a.queueEnteredAt
      ? new Date(a.queueEnteredAt).getTime()
      : (a.createdAt ? new Date(a.createdAt).getTime() : 0);
    const timeB = b.queueEnteredAt
      ? new Date(b.queueEnteredAt).getTime()
      : (b.createdAt ? new Date(b.createdAt).getTime() : 0);

    return timeA - timeB;
  });
}
