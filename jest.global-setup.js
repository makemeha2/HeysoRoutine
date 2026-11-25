// 날짜 계산 테스트가 PC 시간대에 따라 달라지지 않도록, 앱 사용자 기준(한국 시간)으로 고정한다.
// globalSetup 은 테스트 프로세스들이 뜨기 전에 실행되므로 여기서 바꾼 TZ 가 그대로 이어진다.
module.exports = async () => {
  process.env.TZ = "Asia/Seoul";
};
