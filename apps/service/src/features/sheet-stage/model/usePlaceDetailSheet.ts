import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { useReferencePointStore } from '@/entities/reference-point';
import { ROUTE_PATHS } from '@/shared/config';

import { useSheetStageStore } from './sheetStageStore';

/*
 * 상세 아래에 장소 목록을 보여주려면 목록을 불러올 기준이 있어야 한다.
 * 현재 위치 기준이어도 새로고침 직후처럼 좌표를 아직 받지 못했으면 목록을 불러올 수 없다
 */
function canShowPlaceList() {
  const { referencePoint } = useReferencePointStore.getState();
  if (referencePoint?.type === 'currentLocation') {
    return referencePoint.coordinates !== null;
  }

  return referencePoint !== null;
}

/**
 * 장소 상세가 열려 있는 동안 시트 단계를 맞추고, 닫히면 열기 전 단계로 돌려놓는다.
 * 닫기 버튼·뒤로가기·공유 링크 진입을 따로 다루지 않도록 장소 상세 화면이 마운트될 때 호출한다.
 * 장소 목록을 보여줄 수 없으면(현재 위치도 동네도 없이 공유 링크로 들어옴 등) Full 로 열고, 닫으면 온보딩으로 보낸다.
 * 상세에서 다른 장소로 갈 때는 replace 로 이동해, 닫거나 뒤로 가면 한 번에 상세를 벗어나게 한다
 */
export function usePlaceDetailSheet(placeId: number) {
  const navigate = useNavigate();
  const { key } = useLocation();
  // 앱에 처음 들어온 주소는 key 가 'default' 다. 그때는 돌아갈 이전 화면이 앱 안에 없다.
  // 다른 장소로 replace 하면 key 가 새로 생기므로 상세를 처음 열 때 한 번만 판단한다
  const [isFirstEntry] = useState(() => key === 'default');

  // 상세가 열린 채 다른 장소로 바뀌면 화면이 다시 마운트되지 않으므로, 장소가 바뀔 때마다 상세가 보이는 단계로 다시 연다
  useEffect(() => {
    useSheetStageStore
      .getState()
      .openPlaceDetail(canShowPlaceList() ? 'half' : 'full');
  }, [placeId]);

  // 닫을 때는 마지막으로 연 장소의 열기 전 단계로 돌아간다
  useEffect(() => useSheetStageStore.getState().closePlaceDetail, []);

  /*
   * 닫기 버튼에 연결한다. 자동으로 보내는 이동은 replace 로 해서, 뒤로 가기로 닫은 상세에 돌아오지 않게 한다.
   * 목록을 불러올 수 있는지는 닫는 시점에 다시 본다. 상세를 보는 사이 현재 위치 좌표를 받았으면 온보딩 대신 지도 홈으로 간다
   */
  function leavePlaceDetail() {
    if (!canShowPlaceList()) {
      void navigate(ROUTE_PATHS.onboarding, { replace: true });
      return;
    }
    if (isFirstEntry) {
      void navigate(ROUTE_PATHS.mapHome, { replace: true });
      return;
    }
    void navigate(-1);
  }

  return { leavePlaceDetail };
}
