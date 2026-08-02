export interface InputState {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
}

export function createInput(): InputState {
  const state: InputState = { throttle: false, brake: false, left: false, right: false };

  const set = (key: string, value: boolean) => {
    switch (key) {
      case "ArrowUp":
      case "w":
      case "W":
        state.throttle = value;
        break;
      case "ArrowDown":
      case "s":
      case "S":
        state.brake = value;
        break;
      case "ArrowLeft":
      case "a":
      case "A":
        state.left = value;
        break;
      case "ArrowRight":
      case "d":
      case "D":
        state.right = value;
        break;
    }
  };

  window.addEventListener("keydown", (e) => set(e.key, true));
  window.addEventListener("keyup", (e) => set(e.key, false));

  return state;
}
