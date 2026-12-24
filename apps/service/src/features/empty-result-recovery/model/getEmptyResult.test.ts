import { describe, expect, it } from 'vitest';

import { getEmptyResult } from './getEmptyResult';

describe('getEmptyResult', () => {
  describe('반경 안에 장소가 0곳일 때', () => {
    // 화면이 "[거리 500m로 넓히기]" 버튼을 만들 수 있도록 한 단계 넓은 반경을 함께 준다
    it('더 넓힐 반경이 있으면 반경 안에 장소가 없다고 알리고, 한 단계 넓은 반경을 함께 알려줍니다', () => {
      expect(
        getEmptyResult({
          placeCount: 0,
          selectedCategoryPlaceCount: 0,
          radius: 300,
        }),
      ).toEqual({ type: 'noPlacesInRadius', radiusToWiden: 500 });
    });

    it('가장 넓은 반경(2km)이면 더 넓힐 수 없어 주변에 장소가 없다고 알려줍니다', () => {
      expect(
        getEmptyResult({
          placeCount: 0,
          selectedCategoryPlaceCount: 0,
          radius: 2000,
        }),
      ).toEqual({ type: 'noPlacesNearby' });
    });
  });

  describe('반경 안에 장소가 있을 때', () => {
    it('고른 카테고리로 거른 결과가 0곳이면 고른 카테고리에 맞는 장소가 없다고 알려줍니다', () => {
      expect(
        getEmptyResult({
          placeCount: 3,
          selectedCategoryPlaceCount: 0,
          radius: 500,
        }),
      ).toEqual({ type: 'noPlacesInCategories' });
    });

    it('거른 결과가 있으면 빈 결과가 아니라서 null 을 돌려줍니다', () => {
      expect(
        getEmptyResult({
          placeCount: 3,
          selectedCategoryPlaceCount: 1,
          radius: 500,
        }),
      ).toBeNull();
    });
  });
});
