import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ProjectPicker } from "@/components/map/TerrainVerdict";
afterEach(cleanup);
it("offers six labeled native project choices with icons without submitting the form", () => {
  const change = vi.fn(), submit = vi.fn();
  render(<form onSubmit={submit}><ProjectPicker value="home" onChange={change} /></form>);
  expect(screen.getAllByRole("radio")).toHaveLength(6);
  expect(screen.getByRole("radio", { name: "Casa de 1 planta" })).toBeChecked();
  fireEvent.click(screen.getByRole("radio", { name: "Edificio de 4 a 10 plantas" }));
  expect(change).toHaveBeenCalledWith("building"); expect(submit).not.toHaveBeenCalled();
});
