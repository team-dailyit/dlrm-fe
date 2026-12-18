import { describe, expect, it } from 'vitest';

import { getOpeningStatus } from './getOpeningStatus';
import type { OperatingHour } from './place';

// 2026-11-24 은 화요일, 2026-11-23 은 월요일이다
const TUESDAY_12_00 = new Date(2026, 10, 24, 12, 0);
const TUESDAY_13_00 = new Date(2026, 10, 24, 13, 0);
const TUESDAY_21_00 = new Date(2026, 10, 24, 21, 0);
const MONDAY_13_00 = new Date(2026, 10, 23, 13, 0);

// 테스트가 쓰는 월·화만 둔다. 월요일은 휴무, 화요일은 12:00~20:00 영업한다
const OPERATING_HOURS: OperatingHour[] = [
  { dayOfWeek: 'MON', isDayOff: true, openTime: null, closeTime: null },
  { dayOfWeek: 'TUE', isDayOff: false, openTime: '12:00', closeTime: '20:00' },
];

describe('getOpeningStatus', () => {
  describe('서버가 영업 중이라고 할 때', () => {
    it('영업 중으로 알리고, 오늘 닫는 시각을 함께 알려줍니다', () => {
      expect(
        getOpeningStatus(
          { isOpenNow: true, operatingHours: OPERATING_HOURS },
          TUESDAY_13_00,
        ),
      ).toEqual({ type: 'open', closeTime: '20:00' });
    });
  });

  describe('자정을 넘겨 영업하는 장소가 영업 중일 때', () => {
    // 마감 시각이 오픈 시각보다 이르면 다음 날 마감이다. 월요일은 18:00~다음 날 02:00, 화요일은 18:00~다음 날 03:00 영업한다
    const OVERNIGHT_HOURS: OperatingHour[] = [
      {
        dayOfWeek: 'MON',
        isDayOff: false,
        openTime: '18:00',
        closeTime: '02:00',
      },
      {
        dayOfWeek: 'TUE',
        isDayOff: false,
        openTime: '18:00',
        closeTime: '03:00',
      },
    ];

    it('새벽이면 어제 연 영업이 이어지는 중이므로 어제의 마감 시각을 알려줍니다', () => {
      expect(
        getOpeningStatus(
          { isOpenNow: true, operatingHours: OVERNIGHT_HOURS },
          new Date(2026, 10, 24, 1, 0),
        ),
      ).toEqual({ type: 'open', closeTime: '02:00' });
    });

    // 마감 정각에도 서버가 영업 중이라고 하면 오늘 마감이 아니라 이어지던 어제 영업의 마감으로 본다
    it('어제 영업의 마감 정각이면 어제의 마감 시각을 알려줍니다', () => {
      expect(
        getOpeningStatus(
          { isOpenNow: true, operatingHours: OVERNIGHT_HOURS },
          new Date(2026, 10, 24, 2, 0),
        ),
      ).toEqual({ type: 'open', closeTime: '02:00' });
    });

    it('저녁이면 오늘 연 영업이므로 오늘의 마감 시각(다음 날 새벽)을 알려줍니다', () => {
      expect(
        getOpeningStatus(
          { isOpenNow: true, operatingHours: OVERNIGHT_HOURS },
          new Date(2026, 10, 24, 20, 0),
        ),
      ).toEqual({ type: 'open', closeTime: '03:00' });
    });

    it('일요일 새벽이면 토요일에 연 영업의 마감 시각을 알려줍니다', () => {
      const saturdayOvernightHours: OperatingHour[] = [
        {
          dayOfWeek: 'SAT',
          isDayOff: false,
          openTime: '18:00',
          closeTime: '04:00',
        },
      ];

      // 2026-11-29 는 일요일이다
      expect(
        getOpeningStatus(
          { isOpenNow: true, operatingHours: saturdayOvernightHours },
          new Date(2026, 10, 29, 1, 0),
        ),
      ).toEqual({ type: 'open', closeTime: '04:00' });
    });
  });

  describe('어제 영업이 자정을 넘기지 않는 장소가 새벽에 영업 중일 때', () => {
    it('오늘 0시에 연 영업이므로 오늘의 마감 시각을 알려줍니다', () => {
      // 월요일은 12:00~20:00, 화요일은 00:00~06:00 영업한다
      const earlyMorningHours: OperatingHour[] = [
        {
          dayOfWeek: 'MON',
          isDayOff: false,
          openTime: '12:00',
          closeTime: '20:00',
        },
        {
          dayOfWeek: 'TUE',
          isDayOff: false,
          openTime: '00:00',
          closeTime: '06:00',
        },
      ];

      expect(
        getOpeningStatus(
          { isOpenNow: true, operatingHours: earlyMorningHours },
          new Date(2026, 10, 24, 1, 0),
        ),
      ).toEqual({ type: 'open', closeTime: '06:00' });
    });
  });

  describe('오픈과 마감이 모두 00:00인 장소가 영업 중일 때', () => {
    it('24시간 영업으로 알립니다', () => {
      const allDayHours: OperatingHour[] = [
        {
          dayOfWeek: 'TUE',
          isDayOff: false,
          openTime: '00:00',
          closeTime: '00:00',
        },
      ];

      expect(
        getOpeningStatus(
          { isOpenNow: true, operatingHours: allDayHours },
          TUESDAY_13_00,
        ),
      ).toEqual({ type: 'open24Hours' });
    });
  });

  describe('서버가 영업 중이 아니라고 할 때', () => {
    it('오늘이 휴무일이면 오늘 휴무로 알립니다', () => {
      expect(
        getOpeningStatus(
          { isOpenNow: false, operatingHours: OPERATING_HOURS },
          MONDAY_13_00,
        ),
      ).toEqual({ type: 'dayOff' });
    });

    // 정각까지는 오픈 전으로 보므로, 경계인 여는 시각 정각으로 확인한다
    it('오늘 여는 시각까지는 오픈 전으로 알리고, 여는 시각을 함께 알려줍니다', () => {
      expect(
        getOpeningStatus(
          { isOpenNow: false, operatingHours: OPERATING_HOURS },
          TUESDAY_12_00,
        ),
      ).toEqual({ type: 'beforeOpen', openTime: '12:00' });
    });

    it('오늘 여는 시각이 지났으면 영업 종료로 알립니다', () => {
      expect(
        getOpeningStatus(
          { isOpenNow: false, operatingHours: OPERATING_HOURS },
          TUESDAY_21_00,
        ),
      ).toEqual({ type: 'closed' });
    });
  });
});
