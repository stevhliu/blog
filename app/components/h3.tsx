import { withHeadingId } from "./utils";

export function H3({ children }) {
  return (
    <h3 className="group font-medium text-[14px] leading-[20px] my-8 relative scroll-mt-8 text-balance">
      {withHeadingId(children)}
    </h3>
  );
}
