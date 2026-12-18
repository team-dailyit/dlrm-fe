import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import {
  type InitialEntry,
  MemoryRouter,
  useLocation,
  useNavigate,
} from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';

import { useReferencePointStore } from '@/entities/reference-point';
import { ROUTE_PATHS, toPlaceDetailPath } from '@/shared/config';

import { useSheetStageStore } from './sheetStageStore';
import { usePlaceDetailSheet } from './usePlaceDetailSheet';

const SEONGSU_ID = 1_000_000_000_001;
const POPUP_PLACE_ID = 9_000_000_000_101;
const EXHIBITION_PLACE_ID = 9_000_000_000_102;

function getState() {
  return useSheetStageStore.getState();
}

/*
 * 장소 상세 화면이 열리면(마운트) 훅이 시작되고, 닫기·뒤로가기로 경로를 벗어나면(언마운트) 끝난다.
 * 기본은 공유 링크처럼 상세 주소 하나로 앱에 들어온 상태이고, 닫은 뒤 어디로 갔는지 보려고 지금 주소와 이동 함수도 함께 돌려준다
 */
function renderPlaceDetail(
  placeId: number,
  initialEntries: InitialEntry[] = [toPlaceDetailPath(placeId)],
) {
  return renderHook(
    ({ id }) => ({
      sheet: usePlaceDetailSheet(id),
      location: useLocation(),
      navigate: useNavigate(),
    }),
    {
      initialProps: { id: placeId },
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter
          initialEntries={initialEntries}
          initialIndex={initialEntries.length - 1}
        >
          {children}
        </MemoryRouter>
      ),
    },
  );
}

// 스토어는 모듈에 하나만 있어서, 테스트끼리 시트 단계와 기준점이 남지 않도록 처음 상태로 되돌리고 동네 기준으로 시작한다
beforeEach(() => {
  getState().reset();
  useReferencePointStore.getState().reset();
  useReferencePointStore.getState().selectNeighborhood(SEONGSU_ID);
});

describe('usePlaceDetailSheet', () => {
  describe('장소 상세가 열렸을 때', () => {
    it.each(['peek', 'full'] as const)(
      '%s 단계에서 열어도 상세가 보이도록 시트를 Half로 맞춥니다',
      (stage) => {
        getState().setStage(stage);

        renderPlaceDetail(POPUP_PLACE_ID);

        expect(getState().stage).toBe('half');
      },
    );
  });

  describe('장소 상세가 닫혔을 때', () => {
    it('Full로 펼쳐 둔 목록에서 열었으면 Full로 돌아갑니다', () => {
      getState().setStage('full');
      const { unmount } = renderPlaceDetail(POPUP_PLACE_ID);

      unmount();

      expect(getState().stage).toBe('full');
    });

    it('상세를 Full로 펼쳤다 닫아도 상세를 열기 전 단계로 돌아갑니다', () => {
      getState().selectPin();
      const { unmount } = renderPlaceDetail(POPUP_PLACE_ID);
      getState().setStage('full');

      unmount();

      expect(getState().stage).toBe('peek');
    });

    // 지난번에 상세를 열기 전 단계가 남아 있으면 이번에 열기 전 단계 대신 그리로 돌아가게 된다
    it('상세를 닫은 뒤 다른 단계에서 다시 열었다 닫으면 다시 연 단계로 돌아갑니다', () => {
      getState().setStage('full');
      renderPlaceDetail(POPUP_PLACE_ID).unmount();
      getState().setStage('half');

      renderPlaceDetail(EXHIBITION_PLACE_ID).unmount();

      expect(getState().stage).toBe('half');
    });

    // 상세 밖에서 누른 핀은 상세를 닫을 때 돌아갈 곳을 정하지 않는다
    it('핀 요약을 본 뒤 목록을 Full로 펼쳐 상세를 열었다 닫으면 Full로 돌아갑니다', () => {
      getState().selectPin();
      getState().setStage('full');

      renderPlaceDetail(POPUP_PLACE_ID).unmount();

      expect(getState().stage).toBe('full');
    });
  });

  describe('닫기를 눌렀을 때', () => {
    it('지도 홈에서 상세로 왔으면 이전 화면으로 돌아갑니다', () => {
      const { result } = renderPlaceDetail(POPUP_PLACE_ID, [
        { pathname: ROUTE_PATHS.mapHome, state: '목록' },
        toPlaceDetailPath(POPUP_PLACE_ID),
      ]);

      act(() => result.current.sheet.leavePlaceDetail());

      expect(result.current.location).toMatchObject({
        pathname: ROUTE_PATHS.mapHome,
        state: '목록',
      });
    });

    it('공유 링크로 바로 들어왔으면 지도 홈으로 가고, 뒤로 가도 상세로 돌아오지 않습니다', () => {
      const { result } = renderPlaceDetail(POPUP_PLACE_ID);

      act(() => result.current.sheet.leavePlaceDetail());
      act(() => void result.current.navigate(-1));

      expect(result.current.location.pathname).toBe(ROUTE_PATHS.mapHome);
    });
  });

  /*
   * 현재 위치도 동네도 고른 적 없이 상세 주소로 바로 들어온 경우와,
   * 새로고침 직후라 현재 위치 기준의 좌표를 아직 받지 못한 경우는 아래 장소 목록을 불러올 수 없어 같이 다룬다
   */
  describe.each([
    ['기준점 없이', () => useReferencePointStore.getState().reset()],
    [
      '현재 위치 좌표를 받기 전에',
      () =>
        useReferencePointStore.setState({
          referencePoint: { type: 'currentLocation', coordinates: null },
        }),
    ],
  ])('%s 공유 링크로 들어왔을 때', (_situation, setUpReferencePoint) => {
    // 장소 목록을 불러올 수 없는 기준점 상태로 바꾼다
    beforeEach(() => {
      setUpReferencePoint();
    });

    it('아래 장소 목록을 보여줄 수 없으므로 상세를 Full로 엽니다', () => {
      renderPlaceDetail(POPUP_PLACE_ID);

      expect(getState().stage).toBe('full');
    });

    it('닫으면 기준을 고르도록 온보딩으로 보내고, 뒤로 가도 상세로 돌아오지 않습니다', () => {
      const { result } = renderPlaceDetail(POPUP_PLACE_ID);

      act(() => result.current.sheet.leavePlaceDetail());
      expect(result.current.location.pathname).toBe(ROUTE_PATHS.onboarding);

      act(() => void result.current.navigate(-1));
      expect(result.current.location.pathname).toBe(ROUTE_PATHS.onboarding);
    });
  });

  describe('상세가 열린 채 핀 요약에서 다른 장소를 골랐을 때', () => {
    // 상세를 연 뒤, 지도 핀을 눌러 핀 요약(Peek)에서 다른 장소를 고른다
    function selectOtherPlaceFromPinSummary() {
      const detail = renderPlaceDetail(POPUP_PLACE_ID);
      getState().selectPin();
      detail.rerender({ id: EXHIBITION_PLACE_ID });
      return detail;
    }

    it('새 장소 상세를 Half로 엽니다', () => {
      selectOtherPlaceFromPinSummary();

      expect(getState().stage).toBe('half');
    });

    it('닫으면 핀 요약(Peek)으로 돌아갑니다', () => {
      const { unmount } = selectOtherPlaceFromPinSummary();

      unmount();

      expect(getState().stage).toBe('peek');
    });
  });

  /*
   * 상세에서 다른 장소로 갈 때는 replace 로 이동한다. 뒤로 가기 한 번으로 상세를 벗어나게 하려는 것이다.
   * replace 하면 주소의 key 가 새로 생기므로, 처음 들어온 주소인지는 상세를 처음 열 때 판단한 값을 따른다
   */
  describe('상세에서 다른 장소로 넘어간 뒤 닫기를 눌렀을 때', () => {
    function moveToOtherPlace(detail: ReturnType<typeof renderPlaceDetail>) {
      act(
        () =>
          void detail.result.current.navigate(
            toPlaceDetailPath(EXHIBITION_PLACE_ID),
            { replace: true },
          ),
      );
      detail.rerender({ id: EXHIBITION_PLACE_ID });
    }

    it('지도 홈에서 상세로 왔으면 이전 화면으로 돌아갑니다', () => {
      const detail = renderPlaceDetail(POPUP_PLACE_ID, [
        { pathname: ROUTE_PATHS.mapHome, state: '목록' },
        toPlaceDetailPath(POPUP_PLACE_ID),
      ]);
      moveToOtherPlace(detail);

      act(() => detail.result.current.sheet.leavePlaceDetail());

      expect(detail.result.current.location).toMatchObject({
        pathname: ROUTE_PATHS.mapHome,
        state: '목록',
      });
    });

    // 상세 안에서 단계를 바꾼 뒤 넘어가도, 돌아갈 단계는 처음 상세를 열기 전 단계다
    it.each(['half', 'peek'] as const)(
      '%s 단계에서 상세를 열고 Full로 펼친 뒤 넘어가 닫아도 처음 상세를 열기 전 단계로 돌아갑니다',
      (stage) => {
        getState().setStage(stage);
        const detail = renderPlaceDetail(POPUP_PLACE_ID);
        getState().setStage('full');
        moveToOtherPlace(detail);

        detail.unmount();

        expect(getState().stage).toBe(stage);
      },
    );

    it('공유 링크로 바로 들어왔으면 지도 홈으로 가고, 뒤로 가도 상세로 돌아오지 않습니다', () => {
      const detail = renderPlaceDetail(POPUP_PLACE_ID);
      moveToOtherPlace(detail);

      act(() => detail.result.current.sheet.leavePlaceDetail());
      act(() => void detail.result.current.navigate(-1));

      expect(detail.result.current.location.pathname).toBe(ROUTE_PATHS.mapHome);
    });
  });
});
