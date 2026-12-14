import "@testing-library/jest-dom";
import React from "react";
import { render, screen } from "@testing-library/react";
import { useLocation, useNavigate } from "react-router-dom";
import AppNavigation from "./AppNavigation";
import { getNotifications } from "../services/api";

jest.mock("react-router-dom", () => {
  const ReactRuntime = require("react");
  return {
    Link: ({ children, to, ...props }) =>
      ReactRuntime.createElement("a", { href: to, ...props }, children),
    useLocation: jest.fn(),
    useNavigate: jest.fn(),
  };
});

jest.mock("../services/api", () => ({
  getNotifications: jest.fn(),
}));

describe("brand navigation", () => {
  beforeEach(() => {
    localStorage.clear();
    useNavigate.mockReturnValue(jest.fn());
    useLocation.mockReturnValue({ pathname: "/register" });
    getNotifications.mockResolvedValue({ data: [] });
  });

  afterEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
  });

  test("shows the brand on public pages", () => {
    render(<AppNavigation />);

    expect(screen.getByRole("img", { name: "XQueues" })).toHaveClass(
      "brand-logo-standalone"
    );
  });

  test("shows the brand beside navigation on signed-in pages", () => {
    localStorage.setItem("user", JSON.stringify({ id: 4, role: "student" }));
    useLocation.mockReturnValue({ pathname: "/home" });

    render(<AppNavigation />);

    expect(screen.getByRole("img", { name: "XQueues" })).toHaveClass(
      "brand-logo-in-nav"
    );
    expect(screen.getByRole("navigation", { name: "Dashboard navigation" })).toBeInTheDocument();
  });
});
