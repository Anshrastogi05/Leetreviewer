import React from "react";
import type { ToastType } from "./types";

interface ToastProps {
  message: string;
  type:    ToastType;
  visible: boolean;
}

export default function Toast({ message, type, visible }: ToastProps): React.ReactElement {
  return (
    <div
      className={[
        "toast",
        type === "success" ? "success" : "",
        visible             ? "show"    : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {message}
    </div>
  );
}

