import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { MotionConfig } from "motion/react";
import { router } from "./Routes";
import './index.css'
import MainProvider from "./context/MainProvider";

// Every animation that doesn't set its own timing glides on the same soft
// ease-out curve (the CSS transitions use it too, see index.css), and people who
// turn on Reduce Motion get fades instead of movement.
const SMOOTH = { duration: 0.35, ease: [0.22, 1, 0.36, 1] } as const;

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user" transition={SMOOTH}>
      <MainProvider>
          <RouterProvider router={router} />
      </MainProvider>
    </MotionConfig>
  </React.StrictMode>
);
