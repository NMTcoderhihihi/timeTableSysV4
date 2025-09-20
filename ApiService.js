// ApiService.gs

/**
 * CẬP NHẬT: Lấy dữ liệu từ tất cả các trang lịch học với cài đặt tùy chỉnh.
 */
function fetchAllSchedulePages(settings, startDate) {
  Logger.log(
    `ApiService: Bắt đầu lấy lịch học. MSSV: ${settings.studentId}, Ngày BĐ: ${startDate}, PageSize: ${settings.pageSize}`,
  );
  let allEvents = [];
  try {
    const initialResponse = UrlFetchApp.fetch(
      API_URL,
      buildRequestOptions(1, settings, startDate),
    );
    const initialJson = JSON.parse(initialResponse.getContentText());

    if (!initialJson || !initialJson.data || initialJson.data.length < 3) {
      Logger.log(
        "ApiService: Lỗi - API trả về dữ liệu không đúng cấu trúc ở lần gọi đầu tiên.",
      );
      return [];
    }

    allEvents = allEvents.concat(initialJson.data[2]);
    const totalRecords = initialJson.data[1][0].TotalRecord;
    const totalPages = Math.ceil(
      totalRecords / (settings.pageSize || PAGE_SIZE),
    );
    Logger.log(
      `ApiService: Tìm thấy tổng cộng ${totalRecords} buổi học, tương ứng ${totalPages} trang.`,
    );

    for (let page = 2; page <= totalPages; page++) {
      const pageResponse = UrlFetchApp.fetch(
        API_URL,
        buildRequestOptions(page, studentId),
      );
      const pageJson = JSON.parse(pageResponse.getContentText());
      if (pageJson && pageJson.data && pageJson.data.length >= 3) {
        allEvents = allEvents.concat(pageJson.data[2]);
      }
    }
    Logger.log(
      `ApiService: Hoàn tất. Đã lấy được tổng cộng ${allEvents.length} sự kiện.`,
    );
    return allEvents;
  } catch (e) {
    Logger.log(
      `ApiService: Lỗi nghiêm trọng khi lấy dữ liệu API: ${e.toString()}`,
    );
    return [];
  }
}

/**
 * CẬP NHẬT: Xây dựng các tùy chọn cho yêu cầu fetch với cài đặt tùy chỉnh.
 */
function buildRequestOptions(pageIndex, settings, startDate) {
  const payload = {
    StudentID: settings.studentId,
    Ngay: startDate, // Dùng ngày bắt đầu được truyền vào
    PageIndex: pageIndex,
    PageSize: settings.pageSize || PAGE_SIZE, // Dùng pageSize từ cài đặt, nếu không có thì dùng mặc định
  };
  Logger.log(
    `ApiService: Đang tạo payload cho trang ${pageIndex}: ${JSON.stringify(
      payload,
    )}`,
  );
  return {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  };
}
