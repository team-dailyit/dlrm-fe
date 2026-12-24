import { useParams } from 'react-router';

import { toPlaceId } from './model/toPlaceId';

// TODO: 상세 화면 작업에서 placeQueries.detail 로 조회하고, isNotFoundError 인 404 도 아래와 같은 안내로 잇는다. 마크업·문구는 퍼블리싱 후 바꾼다
export default function PlaceDetailPage() {
  const placeId = toPlaceId(useParams().id);
  // 장소 코드로 읽을 수 없으면 조회하지 않는다. 공유 링크가 잘못돼도 지도까지 사라지지 않도록 지도는 두고 시트 안에서만 없는 장소로 알린다
  if (placeId === null) {
    return <h2>종료되었거나 없는 장소예요</h2>;
  }

  return <h2>장소 상세</h2>;
}
