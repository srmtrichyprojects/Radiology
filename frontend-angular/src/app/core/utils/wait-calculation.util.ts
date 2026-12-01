export const DEFAULT_TURNOVER_MINUTES = 5;
export const BIO_BREAK_DURATION_MINUTES = 15;
export const BIO_BREAK_DURATION_SECONDS = BIO_BREAK_DURATION_MINUTES * 60; // 900

export const PRIORITY_RANK: Record<string, number> = {
  P1: 0,
  P2: 1,
  P3: 2,
  P4: 3,
  p1: 0,
  p2: 1,
  p3: 2,
  p4: 3,
};

export const STATUS_RANK: Record<string, number> = {
  active: 0,
  called: 1,
  waiting: 2,
  pending: 2,
  completed: 3,
  'no-show': 4,
  noshow: 4,
};

export function getPriorityRank(priority?: string): number {
  if (!priority) return 99;
  const p = priority.trim().toUpperCase();
  if (p.startsWith('P1')) return 0;
  if (p.startsWith('P2')) return 1;
  if (p.startsWith('P3')) return 2;
  if (p.startsWith('P4')) return 3;
  return PRIORITY_RANK[p] ?? 99;
}

export function calculateRoomWaitTimes(
  roomTokens: any[],
  nowMs = Date.now(),
  turnoverMinutes = DEFAULT_TURNOVER_MINUTES,
  breakDelayMinutes = 0
): Map<number | string, { wait: string; waitMinutes: number; isOverrun: boolean }> {
  const waitMap = new Map();
  if (!roomTokens || roomTokens.length === 0) return waitMap;

  const activeTokens = roomTokens.filter((t) => t.status === 'active');
  const calledTokens = roomTokens.filter((t) => t.status === 'called');
  const waitingTokens = roomTokens.filter((t) => t.status === 'waiting');

  waitingTokens.sort((a, b) => {
    const pa = getPriorityRank(a.priority);
    const pb = getPriorityRank(b.priority);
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
    const pa = getPriorityRank(a.priority);
    const pb = getPriorityRank(b.priority);
    if (pa !== pb) return pa - pb;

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

  let currentTimelineMinutes =
    (activeToken ? remainingActiveMinutes : 0) + (breakDelayMinutes > 0 ? breakDelayMinutes : 0);

  calledTokens.forEach((calledToken) => {
    const procDuration = Number(calledToken.estimated_duration) || 15;

    if (activeToken || breakDelayMinutes > 0) {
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

    if (!activeToken && calledTokens.length === 0 && index === 0 && breakDelayMinutes === 0) {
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
  turnoverMinutes = DEFAULT_TURNOVER_MINUTES,
  roomBreakMap?: Record<string, number | boolean>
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

  Object.entries(roomGroups).forEach(([roomId, roomTokens]) => {
    let delay = 0;
    if (roomBreakMap) {
      const val = roomBreakMap[roomId] ?? roomBreakMap[roomId.replace(/^room-/, '')];
      if (typeof val === 'boolean') {
        delay = val ? BIO_BREAK_DURATION_MINUTES : 0;
      } else if (typeof val === 'number') {
        delay = val;
      }
    }
    const roomWaitMap = calculateRoomWaitTimes(roomTokens, nowMs, turnoverMinutes, delay);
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

    const pa = getPriorityRank(a.priority);
    const pb = getPriorityRank(b.priority);
    if (pa !== pb) {
      return pa - pb;
    }

    const timeA = a.queueEnteredAt
      ? new Date(a.queueEnteredAt).getTime()
      : (a.createdAt ? new Date(a.createdAt).getTime() : 0);
    const timeB = b.queueEnteredAt
      ? new Date(b.queueEnteredAt).getTime()
      : (b.createdAt ? new Date(b.createdAt).getTime() : 0);

    if (timeA !== timeB) return timeA - timeB;
    return String(a.tokenNumber || a.id || '').localeCompare(String(b.tokenNumber || b.id || ''));
  });
}

export const ROOM_NAME_MAP: Record<string, string> = {
  ct301: 'CT Scan Room 1',
  'room-ct301': 'CT Scan Room 1',
  'ct scan room 1': 'CT Scan Room 1',
  'ct scan room': 'CT Scan Room 1',

  dop601: 'Doppler Room 1',
  'room-dop601': 'Doppler Room 1',
  'doppler room 1': 'Doppler Room 1',
  'doppler room': 'Doppler Room 1',

  mam501: 'Mammography Room 1',
  'room-mam501': 'Mammography Room 1',
  'mammography room 1': 'Mammography Room 1',
  'mammography room': 'Mammography Room 1',

  mri401: 'MRI Room 1',
  'room-mri401': 'MRI Room 1',
  'mri room 1': 'MRI Room 1',
  'mri room': 'MRI Room 1',

  usg101: 'Ultrasound Room 1',
  'room-usg101': 'Ultrasound Room 1',
  'ultrasound room 1': 'Ultrasound Room 1',
  'ultrasound room': 'Ultrasound Room 1',

  'x-ray room 1': 'X-Ray Room 1',
  'xray room 1': 'X-Ray Room 1',
  'room-xray201': 'X-Ray Room 1',
  xray201: 'X-Ray Room 1',
  'x-ray room': 'X-Ray Room 1',
};

export function getReadableRoomName(identifier?: string | null): string {
  if (!identifier) return '-';
  const clean = identifier.trim().toLowerCase();
  if (ROOM_NAME_MAP[clean]) {
    return ROOM_NAME_MAP[clean];
  }
  return identifier.trim();
}

