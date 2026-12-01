import { useCallback, useRef, useState } from 'react';

import {
  type ReferencePoint,
  useReferencePointStore,
} from '@/entities/reference-point';
import {
  useLocationPermission,
  useLocationResultHandler,
} from '@/shared/lib/geolocation';

import { useNeighborhoodNoticeStore } from './neighborhoodNoticeStore';

/*
 * 동네 기준으로 보고 있을 때 "내 위치로 보기"를 권하는 안내.
 * 안내가 화면을 크게 바꾸지 않도록, 위치를 받지 못해도 다른 화면(기준 변경 시트 등)을 열지 않고 못 받았다는 상태만 알린다.
 * 위치를 기다리는 동안 기준 변경 시트로 기준을 바꿀 수 있도록 지도 홈에서 호출한다
 */
export function useNeighborhoodNotice() {
  const { isRequesting, requestLocation } = useLocationPermission();
  const referencePoint = useReferencePointStore(
    (state) => state.referencePoint,
  );
  const isDismissed = useNeighborhoodNoticeStore((state) => state.isDismissed);
  const dismissNotice = useNeighborhoodNoticeStore((state) => state.dismiss);
  // 어느 기준에서 위치를 못 받았는지 기억해, 기준이 바뀌면 지난 실패를 새 안내에 붙이지 않는다
  const [failedReferencePoint, setFailedReferencePoint] =
    useState<ReferencePoint | null>(null);
  const requestedReferencePointRef = useRef<ReferencePoint | null>(null);

  /*
   * 위치를 받지 못하면(거부·시간 초과·미지원·오류) 기준은 그대로 둔다.
   * 지도 홈은 위치를 기다리는 동안에도 화면에 남아 있으므로, 그 사이 사용자가 다른 기준을 골랐으면 그 선택을 덮어쓰지 않는다
   */
  const applyLocationResult = useLocationResultHandler(
    requestLocation,
    (result) => {
      const { referencePoint: current, selectCurrentLocation } =
        useReferencePointStore.getState();
      if (current !== requestedReferencePointRef.current) {
        return;
      }
      if (result.status !== 'granted') {
        setFailedReferencePoint(current);
        return;
      }
      selectCurrentLocation(result.coordinates);
    },
  );

  const switchToCurrentLocation = useCallback((): Promise<void> => {
    requestedReferencePointRef.current =
      useReferencePointStore.getState().referencePoint;
    // 다시 시도하는 동안 지난 실패가 남아 있으면 아직 결과가 나오지 않았는데도 실패로 보이므로 시작할 때 거둔다
    setFailedReferencePoint(null);
    return applyLocationResult();
  }, [applyLocationResult]);

  const isNoticeVisible =
    referencePoint?.type === 'neighborhood' && !isDismissed;

  return {
    isNoticeVisible,
    isLocating: isRequesting,
    // 기준을 바꾸면 새 객체가 되므로, 같은 동네로 돌아와도 지난 실패는 보이지 않는다. 안내를 닫았으면 실패도 알리지 않는다
    isLocationFailed:
      isNoticeVisible && failedReferencePoint === referencePoint,
    switchToCurrentLocation,
    dismissNotice,
  };
}
