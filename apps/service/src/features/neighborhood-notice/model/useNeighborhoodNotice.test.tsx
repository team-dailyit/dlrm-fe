import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useReferencePointStore } from '@/entities/reference-point';

import { useNeighborhoodNoticeStore } from './neighborhoodNoticeStore';
import { useNeighborhoodNotice } from './useNeighborhoodNotice';

const SEONGSU_ID = 1_000_000_000_001;
const GANGNAM_ID = 1_000_000_000_002;
const COORDINATES = { lat: 37.5445, lng: 127.0559 };

const POSITION_ERROR_PERMISSION_DENIED = 1;

// jsdom에는 Geolocation API가 없고, 실제 위치 요청을 보내지 않도록 getCurrentPosition을 stub으로 대신한다
const getCurrentPositionStub = vi.fn<Geolocation['getCurrentPosition']>();

function defineNavigatorProperty(
  key: 'geolocation' | 'permissions',
  value: unknown,
) {
  Object.defineProperty(navigator, key, { value, configurable: true });
}

// jsdom에는 Permissions API가 없어, 브라우저가 알려 주는 위치 권한 상태를 직접 정한다
function setupPermission(state: PermissionState) {
  defineNavigatorProperty('permissions', {
    query: () => Promise.resolve(Object.assign(new EventTarget(), { state })),
  });
}

function succeedWithPosition() {
  getCurrentPositionStub.mockImplementation((success) => {
    success({
      coords: { latitude: COORDINATES.lat, longitude: COORDINATES.lng },
    } as GeolocationPosition);
  });
}

function failWithDenied() {
  getCurrentPositionStub.mockImplementation((_success, error) => {
    error?.({
      code: POSITION_ERROR_PERMISSION_DENIED,
    } as GeolocationPositionError);
  });
}

// 위치 응답을 붙잡아 두었다가, 돌려받은 함수를 부르면 그때 성공 또는 거부로 응답한다
function holdPositionUntilReleased(outcome: 'success' | 'denied') {
  let releasePosition = () => {};
  getCurrentPositionStub.mockImplementation((success, error) => {
    releasePosition = () =>
      outcome === 'success'
        ? success({
            coords: { latitude: COORDINATES.lat, longitude: COORDINATES.lng },
          } as GeolocationPosition)
        : error?.({
            code: POSITION_ERROR_PERMISSION_DENIED,
          } as GeolocationPositionError);
  });

  return () => releasePosition();
}

function renderNeighborhoodNotice() {
  return renderHook(() => useNeighborhoodNotice());
}

function getSavedReferencePoint() {
  return useReferencePointStore.getState().referencePoint;
}

// 성수 기준으로 지도를 보던 상태에서 시작한다. 테스트끼리 기준점과 닫은 기록이 남지 않도록 비운다
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  useReferencePointStore.getState().reset();
  useReferencePointStore.getState().selectNeighborhood(SEONGSU_ID);
  useNeighborhoodNoticeStore.setState({ isDismissed: false });
  defineNavigatorProperty('geolocation', {
    getCurrentPosition: getCurrentPositionStub,
  });
  setupPermission('prompt');
});

// 다음 테스트에 navigator stub과 stub 동작이 남지 않도록 지운다
afterEach(() => {
  Reflect.deleteProperty(navigator, 'geolocation');
  Reflect.deleteProperty(navigator, 'permissions');
  getCurrentPositionStub.mockReset();
});

describe('useNeighborhoodNotice', () => {
  describe('동네 기준일 때', () => {
    it('동네 기준 안내를 보여줍니다', () => {
      const { result } = renderNeighborhoodNotice();

      expect(result.current.isNoticeVisible).toBe(true);
    });

    it('위치 권한이 거부된 상태여도 안내를 보여줍니다', async () => {
      setupPermission('denied');

      const { result } = renderNeighborhoodNotice();
      // 권한 상태 조회가 끝난 뒤에도 그대로인지 보려고 조회를 마저 처리한다
      await act(async () => {});

      expect(result.current.isNoticeVisible).toBe(true);
    });
  });

  describe('현재 위치 기준일 때', () => {
    it('동네 기준 안내를 보여주지 않습니다', () => {
      useReferencePointStore.getState().selectCurrentLocation(COORDINATES);

      const { result } = renderNeighborhoodNotice();

      expect(result.current.isNoticeVisible).toBe(false);
    });
  });

  describe('안내를 닫았을 때', () => {
    // 지도 홈을 벗어났다 돌아와 훅이 다시 그려져도 이번 방문 동안은 닫은 채로 둔다
    it('안내를 숨기고, 화면을 다시 그려도 숨긴 채로 둡니다', () => {
      const { result, unmount } = renderNeighborhoodNotice();

      act(() => result.current.dismissNotice());
      expect(result.current.isNoticeVisible).toBe(false);

      unmount();
      const { result: rerendered } = renderNeighborhoodNotice();

      expect(rerendered.current.isNoticeVisible).toBe(false);
    });
  });

  // 화면이 사라진 뒤의 처리는 useLocationResultHandler 테스트가 지킨다
  describe('내 위치로 보기를 눌렀을 때', () => {
    it('위치를 받으면 현재 위치로 기준을 바꾸고 안내를 거둡니다', async () => {
      succeedWithPosition();
      const { result } = renderNeighborhoodNotice();

      await act(() => result.current.switchToCurrentLocation());

      expect(getSavedReferencePoint()).toEqual({
        type: 'currentLocation',
        coordinates: COORDINATES,
      });
      expect(result.current.isNoticeVisible).toBe(false);
    });

    // 거부·시간 초과·미지원·오류는 위치 권한 훅이 구분하고, 이 훅은 성공이 아니면 모두 같이 처리하므로 거부를 대표로 확인한다
    it('위치를 받지 못하면 기준은 그대로 두고, 다른 화면을 열지 않은 채 못 받았다고만 알립니다', async () => {
      failWithDenied();
      const { result } = renderNeighborhoodNotice();

      await act(() => result.current.switchToCurrentLocation());

      expect(getSavedReferencePoint()).toEqual({
        type: 'neighborhood',
        neighborhoodId: SEONGSU_ID,
      });
      expect(result.current.isLocationFailed).toBe(true);
    });

    // 이 훅이 누를 때마다 처리를 감싸므로, 공통 훅의 중복 방지가 그대로 이어지는지 기준을 바꾼 횟수로 본다
    it('위치를 받는 동안 다시 눌러도 위치 요청과 처리는 한 번만 합니다', async () => {
      const releasePosition = holdPositionUntilReleased('success');
      const { result } = renderNeighborhoodNotice();
      let referencePointChanges = 0;
      const unsubscribe = useReferencePointStore.subscribe((state, prev) => {
        if (state.referencePoint !== prev.referencePoint) {
          referencePointChanges += 1;
        }
      });

      let firstSwitch: Promise<void> = Promise.resolve();
      let secondSwitch: Promise<void> = Promise.resolve();
      act(() => {
        firstSwitch = result.current.switchToCurrentLocation();
        secondSwitch = result.current.switchToCurrentLocation();
      });
      await act(async () => {
        releasePosition();
        await Promise.all([firstSwitch, secondSwitch]);
      });
      unsubscribe();

      expect(getCurrentPositionStub).toHaveBeenCalledOnce();
      expect(referencePointChanges).toBe(1);
    });

    // 지도 홈은 위치를 기다리는 동안에도 화면에 남아 있어, 화면이 사라졌는지로는 막을 수 없다
    it.each(['success', 'denied'] as const)(
      '위치를 기다리는 동안 사용자가 다른 동네를 고르면, 위치 응답(%s)으로 그 선택을 덮어쓰거나 실패를 알리지 않습니다',
      async (outcome) => {
        const releasePosition = holdPositionUntilReleased(outcome);
        const { result } = renderNeighborhoodNotice();

        let pendingSwitch: Promise<void> = Promise.resolve();
        act(() => {
          pendingSwitch = result.current.switchToCurrentLocation();
        });
        act(() =>
          useReferencePointStore.getState().selectNeighborhood(GANGNAM_ID),
        );
        await act(async () => {
          releasePosition();
          await pendingSwitch;
        });

        expect(getSavedReferencePoint()).toEqual({
          type: 'neighborhood',
          neighborhoodId: GANGNAM_ID,
        });
        expect(result.current.isLocationFailed).toBe(false);
      },
    );
  });

  describe('위치 실패 안내가 떠 있을 때', () => {
    // 성수 기준에서 내 위치로 보기를 눌렀다가 거부되어 실패 안내가 뜬 상태에서 시작한다
    async function renderAfterLocationFailed() {
      failWithDenied();
      const view = renderNeighborhoodNotice();
      await act(() => view.result.current.switchToCurrentLocation());
      return view;
    }

    it('다시 누르면 위치를 받는 동안 지난 실패 안내를 거둡니다', async () => {
      const { result } = await renderAfterLocationFailed();
      holdPositionUntilReleased('denied');

      act(() => {
        void result.current.switchToCurrentLocation();
      });

      expect(result.current.isLocationFailed).toBe(false);
    });

    it('다른 동네로 바꾸면 지난 실패를 새 안내에 붙이지 않고, 같은 동네로 돌아와도 되살리지 않습니다', async () => {
      const { result } = await renderAfterLocationFailed();

      act(() =>
        useReferencePointStore.getState().selectNeighborhood(GANGNAM_ID),
      );
      expect(result.current.isLocationFailed).toBe(false);

      act(() =>
        useReferencePointStore.getState().selectNeighborhood(SEONGSU_ID),
      );
      expect(result.current.isLocationFailed).toBe(false);
    });

    it('안내를 닫으면 실패도 알리지 않습니다', async () => {
      const { result } = await renderAfterLocationFailed();

      act(() => result.current.dismissNotice());

      expect(result.current.isLocationFailed).toBe(false);
    });
  });
});
