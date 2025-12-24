import TeacherRegister from '../../../models/super_admin_models/sharedModels/teacherModel.js'; 
import Student_Board from '../../../models/student_models/StudentBoard.js';


export const getAllBoardsTeacherCount = async (req, res) => {
  try {
    const boards = await Student_Board.aggregate([
      {
        $lookup: {
          from: 'teacherregisters',
          localField: '_id',
          foreignField: 'board',
          as: 'teachers'
        }
      },
      {
        $project: {
          _id: 1,
          board_name: 1,
          description: 1,
          status: 1,
          teacherCount: { $size: '$teachers' }
        }
      },
      {
        $sort: { board_name: 1 }
      }
    ]);
    
    if (boards.length === 0) {
      return res.status(200).json({
        status: 200,
        success: true,
        message: 'No boards found',
        data: []
      });
    }
    
 
    const totalTeachers = boards.reduce((sum, board) => sum + board.teacherCount, 0);
    
    res.status(201).json({
      status: 201,
      success: true,
      message: 'Boards with teacher counts retrieved successfully',
      data: {
        boards: boards,
        summary: {
          totalBoards: boards.length,
          totalTeachers: totalTeachers
        }
      }
    });
  } catch (error) {
    console.error('Error fetching boards with teacher count:', error);
    res.status(500).json({
      status: 500,
      success: false,
      message: 'Internal server error',
      data: null
    });
  }
};

