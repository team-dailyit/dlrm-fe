import { type Radius, RADIUS_OPTIONS } from '@/shared/model';

/*
 * noPlacesInRadius: 반경 안에 장소가 없다. 화면은 "[거리 500m로 넓히기]" 버튼을 보여주고, 누르면 radiusToWiden 으로 반경을 바꾼다(setRadius).
 *   반경은 사용자가 눌러야 넓힌다. 자동으로 넓히면 사용자가 고른 반경이 말없이 바뀐다
 * noPlacesNearby: 가장 넓은 반경(2km)에서도 장소가 없다. 더 넓힐 수 없다
 * noPlacesInCategories: 장소는 있지만 고른 카테고리에 맞는 장소가 없다. "전체 보기"(clearCategories)로 회복한다
 */
export type EmptyResult =
  | { type: 'noPlacesInRadius'; radiusToWiden: Radius }
  | { type: 'noPlacesNearby' }
  | { type: 'noPlacesInCategories' };

/*
 * 장소 목록이 비었을 때 어떤 빈 결과인지 알려준다. 비지 않았으면 null 이다.
 * radius 는 지금 고른 반경이 아니라 장소 목록을 받은 반경을 넘긴다. 넓힌 반경으로 받기 전의 지난 결과에 새 반경을 붙이면 한 단계 더 넓은 반경을 알리게 된다
 */
export function getEmptyResult({
  placeCount,
  selectedCategoryPlaceCount,
  radius,
}: {
  placeCount: number;
  selectedCategoryPlaceCount: number;
  radius: Radius;
}): EmptyResult | null {
  if (placeCount === 0) {
    const radiusToWiden = RADIUS_OPTIONS.at(RADIUS_OPTIONS.indexOf(radius) + 1);
    return radiusToWiden === undefined
      ? { type: 'noPlacesNearby' }
      : { type: 'noPlacesInRadius', radiusToWiden };
  }
  if (selectedCategoryPlaceCount === 0) {
    return { type: 'noPlacesInCategories' };
  }

  return null;
}
