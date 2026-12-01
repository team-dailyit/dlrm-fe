import { describe, expect, it } from 'vitest';

import { toPlaceId } from './toPlaceId';

describe('toPlaceId', () => {
  it('경로의 장소 코드가 정수 표기면 장소 코드로 읽습니다', () => {
    expect(toPlaceId('9000000000101')).toBe(9_000_000_000_101);
  });

  // Number 로는 숫자로 읽히는 1e3 같은 표기도 정수 표기가 아니므로 함께 확인한다
  it.each(['abc', '1e3'])(
    '경로의 장소 코드가 %s 처럼 정수 표기가 아니면 null 을 돌려줍니다',
    (param) => {
      expect(toPlaceId(param)).toBeNull();
    },
  );

  // 9007199254740993 은 Number 로 읽으면 9007199254740992 가 되어 다른 장소를 조회하게 된다
  it('경로의 장소 코드가 정확히 읽을 수 없을 만큼 긴 숫자면 null 을 돌려줍니다', () => {
    expect(toPlaceId('9007199254740993')).toBeNull();
  });
});
