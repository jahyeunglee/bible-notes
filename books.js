// 새 책을 추가하려면: books/ 폴더에 마크다운 파일을 넣고 아래 목록에 한 줄 추가하세요.
// 목록 순서가 곧 목차·장 이동 순서입니다. 반드시 성경 순서대로 넣으세요(맨 앞 책 1장·맨 뒤 책 마지막 장이 끝).
//   code        : 대한성서공회 사이트의 책 코드 (bible.bskorea.or.kr/bible/NKT/GAL.1 의 GAL)
//   file        : chapterFiles(id, 장 수) → books/<id>/00.md(일러두기) ~ NN.md(각 장)
//   group/abbr  : 목차에서 묶을 분류와 약자
//   translation : (선택) 한글 번역 파일. 한 줄에 "장:절 본문" 형식

/** books/<id>/00.md(일러두기) ~ books/<id>/<NN>.md(각 장) 목록 */
const chapterFiles = (id, count) =>
  Array.from({ length: count + 1 }, (_, i) => `books/${id}/${String(i).padStart(2, "0")}.md`);

window.BOOKS = [
  { id: "matthew", name: "마태복음", group: "복음서", abbr: "마", code: "MAT", file: chapterFiles("matthew", 28), translation: "books/matthew.ko.txt" }, // 장을 끝낼 때마다 숫자를 늘림
  { id: "mark", name: "마가복음", group: "복음서", abbr: "막", code: "MRK", file: chapterFiles("mark", 16), translation: "books/mark.ko.txt" },
  { id: "luke", name: "누가복음", group: "복음서", abbr: "눅", code: "LUK", file: chapterFiles("luke", 24), translation: "books/luke.ko.txt" },
  { id: "john", name: "요한복음", group: "복음서", abbr: "요", code: "JHN", file: chapterFiles("john", 21), translation: "books/john.ko.txt" },
  { id: "acts", name: "사도행전", group: "역사서", abbr: "행", code: "ACT", file: chapterFiles("acts", 28), translation: "books/acts.ko.txt" },
  { id: "romans", name: "로마서", group: "바울서신", abbr: "롬", code: "ROM", file: chapterFiles("romans", 16), translation: "books/romans.ko.txt" },
  { id: "1corinthians", name: "고린도전서", group: "바울서신", abbr: "고전", code: "1CO", file: chapterFiles("1corinthians", 16), translation: "books/1corinthians.ko.txt" },
  { id: "2corinthians", name: "고린도후서", group: "바울서신", abbr: "고후", code: "2CO", file: chapterFiles("2corinthians", 13), translation: "books/2corinthians.ko.txt" },
  { id: "galatians", name: "갈라디아서", group: "바울서신", abbr: "갈", code: "GAL", file: chapterFiles("galatians", 6), translation: "books/galatians.ko.txt" },
];
