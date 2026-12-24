import { Top } from "@toss/tds-mobile";

export default function App() {
  return (
    <main>
      <Top
        title={<Top.TitleParagraph size={22}>쿠뻔치</Top.TitleParagraph>}
        subtitleBottom={
          <Top.SubtitleParagraph size={17}>
            물류센터·일용직 근로자를 위한 근무 기록 및 급여 관리
          </Top.SubtitleParagraph>
        }
      />
      <p>쿠뻔치는 근무처와 제휴하지 않은 독립 서비스예요.</p>
    </main>
  );
}
