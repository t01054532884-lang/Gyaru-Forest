# 44번 광고 · 토스 보상 보강안 (개발 1팀 메모, 12/17)

관리자팀 지적(12/17): 토스에는 AdMob 같은 서버 확인(SSV)이 없다. 그래서 웹에서 RPC로 `ad_start('shop','toss')`를 부르고 15초 뒤 `ad_claim`을 부르면 광고를 안 봐도 하루 500💰를 받을 수 있다.
→ schema-58은 광고 가입이 끝날 때까지 **적용 보류**. 이 메모는 켤 때 같이 넣을 보강안이다. **지금 할 수 있는 것만** 적었다.

## 1. 확인한 사실

| 확인한 곳 | 내용 |
|---|---|
| `@apps-in-toss/web-framework` 3.12 `dist/index.d.ts` | `showFullScreenAd` 이벤트 중 `userEarnedReward`에 담기는 건 `{ unitType, unitAmount }`뿐이다. 서명·거래 번호·서버 콜백 주소 같은 **서버가 확인할 값이 없다**. `loadFullScreenAd`·`showFullScreenAd` 옵션도 `adGroupId`뿐이고 사용자 id나 custom data를 넣는 자리가 없다. |
| 같은 SDK의 `Promotion.grantReward` | 토스 포인트 지급용이다(토스가 돈을 냄). 광고 확인과는 관계없다. |
| 토스 콘솔·문서 | 리워드 광고에 서버 콜백이 있는지는 **콘솔에서만 확인할 수 있다**. 제작자가 광고 그룹을 만들 때 '서버 검증·콜백' 설정이 있는지 봐 주세요. 있으면 AdMob처럼 Worker로 받으면 되고, 그러면 아래 2-1~2-3은 보조로만 남는다. |

결론: SDK만으로는 막을 수 없다. 서버 쪽 조건을 겹쳐서 **얻을 수 있는 양과 대상을 줄이는 방법**만 가능하다.

## 2. 가능한 보강 (schema-58 적용할 때 같이)

### 2-1. 토스 보상은 '토스로 로그인한 계정'만 (가장 효과 큼)
- `ad_start(place, 'toss')`일 때 `toss_accounts`(schema-49)에 `user_id = auth.uid() and unlinked_at is null` 행이 있어야 표를 준다.
- 효과
  - 웹에서 새로 만든 계정이나 여러 개 만든 계정으로는 토스 보상을 받을 수 없다.
  - 토스 계정 하나에 갸루 계정 하나뿐이라(`user_id unique`), 부정으로 얻는 양이 **토스 사용자 1명당 하루 500💰를 넘지 못한다**.
- 남는 위험: 토스로 로그인한 본인이 웹뷰 밖에서 자기 로그인 정보를 꺼내 RPC를 직접 부르는 경우. 일반 사용자가 하기는 어렵다.
- SQL 초안(적용 안 함):
  ```sql
  if plat = 'toss' and not exists (select 1 from toss_accounts t where t.user_id = auth.uid() and t.unlinked_at is null) then
    return jsonb_build_object('error', 'toss_only');
  end if;
  ```
  화면에서는 토스판이 아니거나 토스 로그인이 아니면 광고 버튼을 숨긴다(`toss_only` 안내 문구 하나 추가).

### 2-2. 표는 한 번에 하나만, 간격 두기
- 지금은 '5분 안 미사용 표 3장'까지 허용한다. 토스는 **열린 표 1장**만 허용한다.
- 같은 자리에서 앞선 보상 뒤 **60초**가 지나야 다음 표를 준다. 실제 광고 길이가 15~30초이므로 정상 사용에는 영향이 없다.
- 자동 반복으로 하루치를 몇 초 만에 받는 것을 막고, 기록 간격으로 이상 사용을 가려내기 쉬워진다.

### 2-3. 매일 점검 쿼리 (관리자팀)
- 아래 계정은 의심으로 본다.
  - 하루 8번을 꽉 채우는데 첫 보상과 마지막 보상의 간격이 3분이 안 되는 계정
  - 표 발급부터 받기까지 늘 15~16초에 몰리는 계정
  ```sql
  select user_id, day, count(*) n,
         max(granted_at) - min(created_at) as span,
         percentile_cont(0.5) within group (order by extract(epoch from granted_at - created_at)) as med_sec
  from ad_rewards where status = 'granted' and plat = 'toss' and day >= kst_today() - 7
  group by user_id, day having count(*) >= 6 order by span limit 50;
  ```
- 의심 계정은 `catalog_meta`에 막는 목록(`ad_block`)을 두고 `ad_start`가 거절하게 할 수 있다(필요할 때만).

### 2-4. 토스 상한 따로 두기 (선택)
- `ad_limits`를 판마다 나눈다. 예: `{"toss": {"shop": 3, ...}, "ios": {...}}`
- 토스는 SSV가 생길 때까지 상점 3번(300💰)부터 시작한다. 기획 44의 '출시 2주 뒤 3번' 조정과 같은 장치라서 제작자가 정하면 된다.

## 3. 효과가 없어서 빼는 것
- **화면 코드에 비밀 값을 넣고 Worker가 확인하는 방식**: 번들에 들어간 값은 누구나 꺼낼 수 있다.
- **userEarnedReward의 unitType·unitAmount를 서버로 보내는 방식**: 화면이 만드는 값이라 위조할 수 있다.
- **토스 `getAnonymousKey`·`getUserKeyForGame` 해시를 보내는 방식**: 이것도 화면이 보내는 값이다. 서버가 토스 API로 확인할 수 있는 건 로그인 때뿐이고, 그건 2-1과 같다.

## 4. 켤 때 순서 (제안)
1. 제작자가 토스 광고 그룹을 만들면서 서버 콜백 설정이 있는지 확인한다.
2. **있으면**: 1팀이 Worker `/ads/toss` 받는 곳을 만들고, `ad_claim`의 토스 지급을 콜백으로 옮긴다(iOS와 같은 방식).
3. **없으면**: schema-58에 2-1과 2-2를 넣은 판(1팀이 준비)을 관리자 검토 후 적용하고, 2-3 점검을 1주일 돌린다.
