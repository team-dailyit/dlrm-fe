/*
 * 장소 상세 경로(/map/place/:id)의 :id 를 장소 코드로 바꾼다. 장소 코드로 읽을 수 없으면 null 이다.
 * 주소창은 사용자가 고칠 수 있고 Number 는 1e3·0x10 같은 표기도 숫자로 읽으므로, 숫자로만 된 문자열인지 먼저 본다.
 * 너무 긴 숫자는 Number 가 반올림해 다른 장소 코드가 되므로 정확히 읽을 수 있는 정수만 받는다
 */
export function toPlaceId(param: string | undefined): number | null {
  if (!param || !/^\d+$/.test(param)) {
    return null;
  }
  const placeId = Number(param);

  return Number.isSafeInteger(placeId) ? placeId : null;
}
