from urllib.parse import urlencode

from fastapi import APIRouter, Depends, Form, Request
from fastapi.responses import HTMLResponse, RedirectResponse
from sqlalchemy.orm import Session, joinedload

from .. import models
from ..database import get_db
from ..templating import templates
from ..utils import parse_id

router = APIRouter()

def _redirect(back_to: str, **params) -> RedirectResponse:
    """Send the user back to wherever they triggered the action from (the
    global Devices page, or a station's own detail page) instead of always
    jumping to /devices."""
    base = back_to if back_to.startswith("/") else "/devices"
    # back_to may already carry the page's own filters (?category_id=...), so
    # the flash message is appended rather than starting a second "?".
    sep = "&" if "?" in base else "?"
    return RedirectResponse(f"{base}{sep}{urlencode(params)}", status_code=303)


DEFAULT_STATION_CODE = "ADN1"


@router.get("/devices", response_class=HTMLResponse)
def list_devices(
    request: Request,
    station_id: str | None = None,
    category_id: str = "",
    q: str = "",
    db: Session = Depends(get_db),
):
    """Every device is rendered (a few hundred rows); station / category /
    name filtering happens in the browser (static/js/device-filter.js) so
    typing filters instantly and ticked rows survive a filter change - the
    old submit-and-reload filter dropped every tick. The query parameters
    only preset the filter controls (e.g. after an edit redirects back)."""
    if station_id is None:
        # Fresh visit (no filter in the URL at all, as opposed to the user
        # explicitly picking "Tất cả trạm" which sends station_id=""): default
        # to the station most people are working with.
        default_station = db.query(models.Station).filter_by(code=DEFAULT_STATION_CODE).first()
        station_id = default_station.id if default_station else None
    else:
        station_id = parse_id(station_id)

    devices = (
        db.query(models.Device)
        .options(joinedload(models.Device.station), joinedload(models.Device.category))
        .join(models.Station)
        .order_by(models.Station.code, models.Device.name)
        .all()
    )
    stations = db.query(models.Station).order_by(models.Station.code).all()
    categories = db.query(models.Category).order_by(models.Category.sort_order).all()

    return templates.TemplateResponse(
        "devices.html",
        {
            "request": request,
            "devices": devices,
            "stations": stations,
            "categories": categories,
            "filter_station_id": station_id,
            "filter_category_id": parse_id(category_id),
            "q": q,
            "active_nav": "devices",
        },
    )


@router.post("/devices")
def create_device(
    station_id: int = Form(...),
    category_id: int = Form(...),
    name: str = Form(...),
    record_no: str = Form(""),
    configuration: str = Form(""),
    back_to: str = Form("/devices"),
    db: Session = Depends(get_db),
):
    if not name.strip():
        return _redirect(back_to, error="Thiếu tên thiết bị")
    db.add(
        models.Device(
            station_id=station_id,
            category_id=category_id,
            name=name.strip(),
            record_no=record_no.strip(),
            configuration=configuration.strip(),
        )
    )
    db.commit()
    return _redirect(back_to, ok="Đã thêm thiết bị")


@router.post("/devices/{device_id}/edit")
def edit_device(
    device_id: int,
    station_id: int = Form(...),
    category_id: int = Form(...),
    name: str = Form(...),
    record_no: str = Form(""),
    configuration: str = Form(""),
    back_to: str = Form("/devices"),
    db: Session = Depends(get_db),
):
    device = db.get(models.Device, device_id)
    if device is None:
        return _redirect(back_to, error="Không tìm thấy thiết bị")
    device.station_id = station_id
    device.category_id = category_id
    device.name = name.strip()
    device.record_no = record_no.strip()
    device.configuration = configuration.strip()
    db.commit()
    return _redirect(back_to, ok="Đã lưu thay đổi")


@router.post("/devices/{device_id}/delete")
def delete_device(device_id: int, back_to: str = Form("/devices"), db: Session = Depends(get_db)):
    device = db.get(models.Device, device_id)
    if device is None:
        return _redirect(back_to, error="Không tìm thấy thiết bị")
    db.delete(device)
    db.commit()
    return _redirect(back_to, ok="Đã xoá thiết bị")


@router.post("/devices/bulk-delete")
def bulk_delete_devices(
    device_ids: list[int] = Form(default=[]),
    back_to: str = Form("/devices"),
    db: Session = Depends(get_db),
):
    if not device_ids:
        return _redirect(back_to, error="Chưa chọn thiết bị nào")
    count = (
        db.query(models.Device)
        .filter(models.Device.id.in_(device_ids))
        .delete(synchronize_session=False)
    )
    db.commit()
    return _redirect(back_to, ok=f"Đã xoá {count} thiết bị")


@router.post("/devices/bulk-record-no")
def bulk_set_record_no(
    device_ids: list[int] = Form(default=[]),
    record_no: str = Form(""),
    back_to: str = Form("/devices"),
    db: Session = Depends(get_db),
):
    """Set the same "số hồ sơ" on many devices at once - e.g. splitting one
    station's transmission devices into TD-01 (maintenance day 1) and TD-02
    (day 2), which the Generate page then offers as one-click groups."""
    record_no = record_no.strip()
    if not device_ids:
        return _redirect(back_to, error="Chưa chọn thiết bị nào")
    if not record_no:
        return _redirect(back_to, error="Chưa nhập số hồ sơ mới")
    count = (
        db.query(models.Device)
        .filter(models.Device.id.in_(device_ids))
        .update({models.Device.record_no: record_no}, synchronize_session=False)
    )
    db.commit()
    return _redirect(back_to, ok=f"Đã đổi số hồ sơ của {count} thiết bị thành {record_no}")
