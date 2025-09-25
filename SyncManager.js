// SyncManager.gs

/**
 * =====================================================================================
 * HÀM KHỞI ĐỘNG LUỒNG ĐỒNG BỘ CHÍNH (QUẢN ĐỐC)
 * =====================================================================================
 * @param {string} syncMode - Chế độ đồng bộ: 'full' (toàn bộ) hoặc 'cyclical' (chu kỳ).
 */
function startSyncProcess(syncMode = "cyclical") {
  Logger.log(
    `SyncManager: Bắt đầu quy trình đồng bộ. Chế độ: ${syncMode.toUpperCase()}`,
  );
  if (isSystemLocked()) {
    Logger.log(
      "SyncManager: Hệ thống đang bị khóa bởi một tiến trình khác. Hủy bỏ yêu cầu mới.",
    );
    return;
  }
  setSystemLock(true);

  try {
    Logger.log(
      `SyncManager: Bắt đầu quy trình đồng bộ. Chế độ: ${syncMode.toUpperCase()}`,
    );
    // KHÓA HỆ THỐNG
    setSystemLock(true);

    // --- BƯỚC 1: KIỂM TRA CẤU HÌNH VÀ LẤY CALENDAR ---
    const settings = getUserSettings();
    if (!settings.studentId) {
      Logger.log(
        "SyncManager: Hệ thống đang bị khóa bởi một tiến trình khác. Hủy bỏ yêu cầu mới.",
      );
      return;
    }

    // Lấy đối tượng Calendar với logic "tự phục hồi"
    const calendar = getCalendar();
    if (!calendar) {
      Logger.log(
        "SyncManager: LỖI - Không thể lấy hoặc tạo Calendar. Dừng lại.",
      );
      return;
    }

    // Dọn dẹp trigger hàng đợi cũ (nếu có) để bắt đầu một chu trình mới
    deleteQueueTrigger();

    // --- BƯỚC 2: TRUY VẤN DỮ LIỆU TỪ API ---
    const apiStartDate =
      syncMode === "full" ? settings.syncStartDate : new Date().toISOString();
    Logger.log(
      `SyncManager: Truy vấn API với ngày bắt đầu là: ${apiStartDate}`,
    );

    const allEventsFromAPI = fetchAllSchedulePages(settings, apiStartDate);

    // Kiểm tra an toàn: Dừng lại nếu API không trả về dữ liệu
    if (!allEventsFromAPI || allEventsFromAPI.length === 0) {
      Logger.log(
        "SyncManager: API không trả về dữ liệu. Dừng lại để bảo vệ lịch hiện tại.",
      );
      return;
    }
    Logger.log(
      `SyncManager: Lấy thành công ${allEventsFromAPI.length} sự kiện từ API.`,
    );

    // --- BƯỚC 3: DỌN DẸP LỊCH CŨ TRÊN GOOGLE CALENDAR ---
    let deleteStartDate;
    if (syncMode === "full") {
      deleteStartDate = new Date(settings.syncStartDate);
      Logger.log(
        `SyncManager (Full Sync): Sẽ xóa tất cả sự kiện từ ngày ${deleteStartDate.toLocaleDateString(
          "vi-VN",
        )}.`,
      );
    } else {
      deleteStartDate = new Date(); // Chế độ chu kỳ chỉ xóa từ bây giờ
      Logger.log(
        `SyncManager (Cyclical Sync): Sẽ xóa tất cả sự kiện từ bây giờ trở đi.`,
      );
    }

    const sixMonthsFromNow = new Date(
      deleteStartDate.getFullYear(),
      deleteStartDate.getMonth() + 6,
      deleteStartDate.getDate(),
    );
    const eventsToDelete = calendar.getEvents(
      deleteStartDate,
      sixMonthsFromNow,
    );

    if (eventsToDelete.length > 0) {
      Logger.log(
        `SyncManager: Tìm thấy ${eventsToDelete.length} sự kiện để xóa...`,
      );
      for (const event of eventsToDelete) {
        try {
          event.deleteEvent();
          Utilities.sleep(300); // Nghỉ 0.3 giây giữa mỗi lần xóa
        } catch (e) {
          // Lỗi có thể xảy ra nếu sự kiện không tồn tại (hiếm), bỏ qua
        }
      }
      Logger.log("SyncManager: Đã dọn dẹp xong lịch cũ.");
    } else {
      Logger.log("SyncManager: Không có sự kiện cũ nào cần xóa.");
    }

    // --- BƯỚC 4: TẠO HÀNG ĐỢI VÀ BẮT ĐẦU XỬ LÝ ---
    PropertiesService.getUserProperties().setProperty(
      QUEUE_PROPERTY,
      JSON.stringify(allEventsFromAPI),
    );
    Logger.log(
      `SyncManager: Đã lưu ${allEventsFromAPI.length} sự kiện mới vào hàng đợi.`,
    );

    // Ghi lại dấu thời gian hoàn tất giai đoạn chuẩn bị
    PropertiesService.getUserProperties().setProperty(
      "lastSyncTimestamp",
      new Date().getTime().toString(),
    );

    // Bắt đầu xử lý lô đầu tiên
    processQueue();
  } catch (e) {
    Logger.log(
      `SyncManager: LỖI NGHIÊM TRỌNG trong startSyncProcess: ${e.toString()}. Mở khóa hệ thống.`,
    );
    // Mở khóa khẩn cấp nếu có lỗi
    setSystemLock(false);
    // Ném lại lỗi để có thể thấy trong nhật ký thực thi
    throw e;
  }
}

/**
 * =====================================================================================
 * HÀM XỬ LÝ HÀNG ĐỢI (CÔNG NHÂN)
 * =====================================================================================
 */
function processQueue() {
  Logger.log("ProcessQueue: Bắt đầu xử lý một lô từ hàng đợi...");
  const userProperties = PropertiesService.getUserProperties();
  const queueJson = userProperties.getProperty(QUEUE_PROPERTY);

  // --- KIỂM TRA ĐIỀU KIỆN DỪNG ---
  if (!queueJson) {
    Logger.log("ProcessQueue: Hàng đợi không tồn tại. Hoàn tất công việc.");
    deleteQueueTrigger();
    return;
  }
  let eventsInQueue = JSON.parse(queueJson);
  if (eventsInQueue.length === 0) {
    Logger.log("ProcessQueue: Hàng đợi đã trống. Hoàn tất công việc.");
    userProperties.deleteProperty(QUEUE_PROPERTY);
    deleteQueueTrigger();
    return;
  }

  // --- LẤY CALENDAR VÀ LÔ DỮ LIỆU ---
  const calendar = getCalendar();
  if (!calendar) {
    Logger.log(
      "ProcessQueue: LỖI - Không thể lấy Calendar. Dừng xử lý hàng đợi.",
    );
    return;
  }
  const batchToProcess = eventsInQueue.splice(0, BATCH_SIZE);
  Logger.log(
    `ProcessQueue: Còn lại ${eventsInQueue.length} sự kiện. Đang xử lý ${batchToProcess.length} sự kiện trong lô này...`,
  );

  const now = new Date();

  // --- XỬ LÝ TỪNG SỰ KIỆN TRONG LÔ ---
  for (const eventData of batchToProcess) {
    const startTime = new Date(eventData.ThoiGianBD);
    const endTime = new Date(eventData.ThoiGianKT);

    // Lọc các sự kiện không hợp lệ hoặc đã kết thúc hoàn toàn
    if (!VALID_STATUSES.includes(eventData.TinhTrang) || endTime < now) {
      continue;
    }

    // Tạo tiêu đề và mô tả
    const eventTitle = `[${eventData.TenPhong}] ${eventData.TenMonHoc}`;
    const soTiet = eventData.SoTietBuoi
      ? eventData.SoTietBuoi / 45 + " tiết"
      : "Không xác định";
    const loaiBuoi = eventData.Type === 0 ? "Lý thuyết" : "Thực hành";
    const description =
      `--- CHI TIẾT BUỔI HỌC ---\nMôn học: ${eventData.TenMonHoc}\nLớp học phần: ${eventData.TenNhom}\nGiáo viên: ${eventData.GiaoVien}\n\nĐịa điểm: ${eventData.TenPhong} (${eventData.TenCoSo})\nLoại: ${loaiBuoi}\nThời lượng: ${soTiet}`.trim();

    // Tạo sự kiện và nghỉ 1 giây
    calendar.createEvent(eventTitle, startTime, endTime, {
      description: description,
    });
    Logger.log(
      `✅ Đã tạo: ${eventTitle} lúc ${startTime.toLocaleString("vi-VN")}`,
    );
    Utilities.sleep(1000);
  }

  // --- CẬP NHẬT HÀNG ĐỢI VÀ TẠO TRIGGER TIẾP THEO ---
  userProperties.setProperty(QUEUE_PROPERTY, JSON.stringify(eventsInQueue));

  if (eventsInQueue.length > 0) {
    deleteQueueTrigger(); // Xóa trigger cũ

    // ** MODIFIED: Sử dụng giá trị độ trễ từ cài đặt
    const settings = getUserSettings(); // Lấy cài đặt
    const delay = settings.queueDelayMinutes || DEFAULT_QUEUE_DELAY_MINUTES; // Lấy giá trị hoặc dùng mặc định

    ScriptApp.newTrigger(QUEUE_TRIGGER_HANDLER)
      .timeBased()
      .after(delay * 60 * 1000) // Sử dụng biến delay
      .create();
    Logger.log(
      `ProcessQueue: Vẫn còn sự kiện. Đã tạo trigger để xử lý lô tiếp theo sau ${delay} phút.`,
    );
  } else {
    Logger.log("ProcessQueue: Đã xử lý xong tất cả sự kiện!");
    userProperties.deleteProperty(QUEUE_PROPERTY);
    deleteQueueTrigger();

    // MỞ KHÓA HỆ THỐNG KHI HOÀN TẤT
    setSystemLock(false);
  }
}
