import type { DayOfWeek, OperatingHour, Place } from './place';

// Date.getDay() 가 일요일을 0으로 세므로 그 순서대로 요일을 둔다
const DAYS_FROM_SUNDAY: DayOfWeek[] = [
  'SUN',
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
];

// 서버는 오픈과 마감이 모두 00:00 이면 24시간 영업으로 준다
const OPEN_24_HOURS_TIME = '00:00';

/*
 * 오늘 영업 상태. 화면이 "21:00까지"·"12:00 오픈" 같은 문구를 만들 수 있도록 시각을 함께 준다.
 * 자정을 넘겨 영업하면 닫는 시각은 다음 날 시각이다(18:00~02:00 영업이면 "02:00"까지).
 * 서버 데이터가 맞지 않아 오늘 영업시간이 없으면 닫는 시각은 null 이다
 */
export type OpeningStatus =
  | { type: 'open'; closeTime: string | null }
  | { type: 'open24Hours' }
  | { type: 'dayOff' }
  | { type: 'beforeOpen'; openTime: string }
  | { type: 'closed' };

// "09:05" 형식. 영업시간과 같은 형식이라 문자열로 바로 비교할 수 있다
function toTimeText(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return `${hours}:${minutes}`;
}

function isOpen24Hours({ openTime, closeTime }: OperatingHour): boolean {
  return openTime === OPEN_24_HOURS_TIME && closeTime === OPEN_24_HOURS_TIME;
}

// 서버는 마감 시각이 오픈 시각보다 이르면 다음 날 마감으로 준다(18:00~02:00)
function findOvernightCloseTime({
  openTime,
  closeTime,
}: OperatingHour): string | null {
  return openTime !== null && closeTime !== null && closeTime < openTime
    ? closeTime
    : null;
}

/*
 * 영업 중인지는 서버 값(isOpenNow)을 따르고, 시각만 영업시간에서 가져온다.
 * 오늘과 지금 시각은 기기 시각 기준이다
 */
export function getOpeningStatus(
  { isOpenNow, operatingHours }: Pick<Place, 'isOpenNow' | 'operatingHours'>,
  now: Date,
): OpeningStatus {
  const findHours = (dayIndex: number) =>
    operatingHours.find(
      ({ dayOfWeek }) => dayOfWeek === DAYS_FROM_SUNDAY[(dayIndex + 7) % 7],
    );
  const todayHours = findHours(now.getDay());
  const nowText = toTimeText(now);

  if (isOpenNow) {
    if (todayHours && isOpen24Hours(todayHours)) {
      return { type: 'open24Hours' };
    }
    // 새벽에 영업 중이면 어제 연 영업이 자정을 넘겨 이어지는 중이므로 어제의 마감 시각을 알려준다.
    // 마감 정각에 서버가 아직 영업 중이라고 하면 그 마감까지로 보도록 정각도 어제 영업에 넣는다
    const yesterdayHours = findHours(now.getDay() - 1);
    const carriedOverCloseTime =
      yesterdayHours && findOvernightCloseTime(yesterdayHours);
    if (carriedOverCloseTime && nowText <= carriedOverCloseTime) {
      return { type: 'open', closeTime: carriedOverCloseTime };
    }
    return { type: 'open', closeTime: todayHours?.closeTime ?? null };
  }
  if (!todayHours || todayHours.isDayOff || todayHours.openTime === null) {
    return { type: 'dayOff' };
  }

  // 여는 시각 정각에 서버의 영업 중 반영이 늦어도 "영업 종료"로 보이지 않도록 정각까지는 오픈 전으로 본다
  return nowText <= todayHours.openTime
    ? { type: 'beforeOpen', openTime: todayHours.openTime }
    : { type: 'closed' };
}
