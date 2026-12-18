import { create } from 'zustand';

import type { SheetStage } from './sheetStage';

type SheetStageState = {
  stage: SheetStage;
  // 장소 상세를 닫을 때 돌아갈 단계. 상세가 열려 있지 않으면 null 이다
  stageBeforeDetail: SheetStage | null;
};

type SheetStageActions = {
  setStage: (stage: SheetStage) => void;
  selectPin: () => void;
  openPlaceDetail: (openStage: SheetStage) => void;
  closePlaceDetail: () => void;
  reset: () => void;
};

const initialState: SheetStageState = {
  stage: 'half',
  stageBeforeDetail: null,
};

/*
 * 지도 홈과 그 위에 겹쳐 열리는 장소 상세(Outlet)가 같은 시트를 쓰므로 스토어 하나에 둔다.
 * 새로고침하면 다시 Half 로 시작해야 해서 persist 하지 않는다
 */
export const useSheetStageStore = create<SheetStageState & SheetStageActions>()(
  (set) => ({
    ...initialState,
    setStage: (stage) => set({ stage }),
    // 핀 요약이 보이도록 시트를 내린다. 상세가 열린 채 핀을 눌렀으면 상세를 닫을 때 핀 요약으로 돌아간다
    selectPin: () =>
      set(({ stageBeforeDetail }) => ({
        stage: 'peek',
        stageBeforeDetail: stageBeforeDetail === null ? null : 'peek',
      })),
    // 상세가 열린 채 다른 장소로 넘어가면 상세 안에서의 단계가 아니라 처음 상세를 열기 전 단계를 지킨다
    openPlaceDetail: (openStage) =>
      set(({ stage, stageBeforeDetail }) => ({
        stageBeforeDetail: stageBeforeDetail ?? stage,
        stage: openStage,
      })),
    closePlaceDetail: () =>
      set(({ stage, stageBeforeDetail }) => ({
        stage: stageBeforeDetail ?? stage,
        stageBeforeDetail: null,
      })),
    reset: () => set(initialState),
  }),
);
