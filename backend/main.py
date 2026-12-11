from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager, suppress
from typing import Any, Optional

from fastapi import Body, FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from sim.state_machine import SimulationEngine

DEFAULT_CAMPUS_ROUTE: list[list[float]] = [
    [17.5165, 78.6272],
    [17.5181, 78.6288],
    [17.5198, 78.6305],
    [17.5214, 78.6321],
    [17.5230, 78.6338],
]


class CreateOrderRequest(BaseModel):
    restaurant_name: str = "Campus Tandoor Hub"
    customer_name: str = "Hostel Block A"
    items: list[str] = Field(default_factory=lambda: ["Paneer Roll", "Masala Chai"])
    kpt_mins: float = Field(default=6.0, ge=0.0)
    freshness_limit_mins: float = Field(default=25.0, ge=1.0)
    target_delivery_mins: Optional[float] = Field(default=None, ge=0.0)
    buffer_mins: float = Field(default=2.0, ge=0.0)
    route_coords: Optional[list[list[float]]] = None


class TrafficChaosRequest(BaseModel):
    multiplier: float = Field(default=3.5, ge=1.0)
    segment_idx: Optional[int] = Field(default=None, ge=0)
    rider_id: Optional[str] = None


class KitchenDelayRequest(BaseModel):
    extra_mins: float = Field(default=5.0, ge=0.5)
    order_id: Optional[str] = None


class SpawnPoolOrderRequest(BaseModel):
    restaurant_name: str = "Zest Campus Kitchen"
    customer_name: str = "Academic Block C"
    items: list[str] = Field(default_factory=lambda: ["Veg Biryani", "Raita"])
    kpt_mins: float = Field(default=5.0, ge=0.0)
    freshness_limit_mins: float = Field(default=25.0, ge=20.0)
    route_coords: Optional[list[list[float]]] = None


class ConnectionManager:
    """Manages active WebSocket simulation subscribers."""

    def __init__(self) -> None:
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, payload: dict[str, Any]) -> None:
        stale: list[WebSocket] = []
        for connection in list(self.active_connections):
            try:
                await connection.send_json(payload)
            except Exception:
                stale.append(connection)
        for conn in stale:
            self.disconnect(conn)


engine = SimulationEngine(time_scale=10.0)
manager = ConnectionManager()


async def simulation_loop() -> None:
    """Advance the simulation every 1.0 real second and broadcast snapshots."""
    while True:
        await asyncio.sleep(1.0)
        await engine.step(real_dt_seconds=1.0)
        await manager.broadcast(engine.get_snapshot())


@asynccontextmanager
async def lifespan(_: FastAPI):
    task = asyncio.create_task(simulation_loop())
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


app = FastAPI(
    title="ZestFlow Simulation API",
    version="0.1.0",
    description="Event-driven campus food delivery & logistics simulator.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health() -> dict[str, Any]:
    snapshot = engine.get_snapshot()
    return {
        "status": "ok",
        "sim_time": snapshot["sim_time"],
        "active_algorithm": snapshot["active_algorithm"],
        "active_orders": len(snapshot["orders"]),
        "riders": len(snapshot["riders"]),
    }


@app.post("/orders/create")
async def create_order(payload: CreateOrderRequest) -> dict[str, Any]:
    route = (
        payload.route_coords
        if payload.route_coords and len(payload.route_coords) >= 2
        else DEFAULT_CAMPUS_ROUTE
    )
    order = await engine.create_order(
        restaurant_name=payload.restaurant_name,
        customer_name=payload.customer_name,
        items=payload.items,
        route_coords=route,
        kpt_mins=payload.kpt_mins,
        freshness_limit_mins=payload.freshness_limit_mins,
        target_delivery_mins=payload.target_delivery_mins,
        buffer_mins=payload.buffer_mins,
    )
    return {"order": order, "active_algorithm": engine.active_algorithm}


@app.post("/chaos/traffic")
async def chaos_traffic(
    payload: Optional[TrafficChaosRequest] = Body(default=None),
) -> dict[str, Any]:
    req = payload or TrafficChaosRequest()
    return await engine.inject_traffic_jam(
        multiplier=req.multiplier,
        segment_idx=req.segment_idx,
        rider_id=req.rider_id,
    )


@app.post("/chaos/kitchen-delay")
async def chaos_kitchen_delay(
    payload: Optional[KitchenDelayRequest] = Body(default=None),
) -> dict[str, Any]:
    req = payload or KitchenDelayRequest()
    return await engine.inject_kitchen_delay(
        extra_mins=req.extra_mins,
        order_id=req.order_id,
    )


@app.post("/chaos/spawn-pool-order")
async def chaos_spawn_pool_order(
    payload: Optional[SpawnPoolOrderRequest] = Body(default=None),
) -> dict[str, Any]:
    req = payload or SpawnPoolOrderRequest()
    route = (
        req.route_coords
        if req.route_coords and len(req.route_coords) >= 2
        else DEFAULT_CAMPUS_ROUTE
    )
    order = await engine.create_order(
        restaurant_name=req.restaurant_name,
        customer_name=req.customer_name,
        items=req.items,
        route_coords=route,
        kpt_mins=req.kpt_mins,
        freshness_limit_mins=max(20.0, req.freshness_limit_mins),
    )
    return {"order": order, "active_algorithm": engine.active_algorithm}


@app.websocket("/ws/simulation")
async def websocket_simulation(websocket: WebSocket) -> None:
    await manager.connect(websocket)
    try:
        await websocket.send_json(engine.get_snapshot())
        while True:
            message = await websocket.receive_text()
            if message.strip().upper() == "RESET":
                await engine.reset()
                await manager.broadcast(engine.get_snapshot())
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception:
        manager.disconnect(websocket)
